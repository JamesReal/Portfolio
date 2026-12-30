import assert from 'node:assert/strict';
import test from 'node:test';
import { DATASET_SEED, generateSharedDataset } from '../src/data/seed.ts';
import {
  applyTankFault,
  buildNormalizedRows,
  buildProductionPlan,
  canTransitionState,
  computeOpsKpis,
  evaluateApiRetry,
  evaluateJourneyQaGate,
  filterSegmentAudience,
  isReadyForGoLive,
  parseCsvText,
  setManualValvePct,
  simulateCaseFileTrend,
  suggestFieldMapping,
  validateNormalizedRows,
  type ApiMessageRecord,
  type CellarTank,
} from '../src/lib/core.ts';

test('shared dataset is deterministic with fixed seed', () => {
  const a = generateSharedDataset(DATASET_SEED);
  const b = generateSharedDataset(DATASET_SEED);
  assert.equal(a.customers.length, 200);
  assert.equal(a.tanks.length, 8);
  assert.equal(a.products.length, 4);
  assert.equal(a.materials.length, 5);
  assert.deepEqual(a.batches, b.batches);
  assert.deepEqual(a.customers, b.customers);
});

test('Module 1: partial-fill fault fails to cool until fix applied, full fill masks fault', () => {
  const halfBroken = simulateCaseFileTrend(50, false);
  const halfFixed = simulateCaseFileTrend(50, true);
  const fullBroken = simulateCaseFileTrend(95, false);

  assert.ok(halfBroken.at(-1)!.tempF > 44, 'half-fill without fix stays warm');
  assert.ok(halfFixed.at(-1)!.tempF < 36, 'half-fill with fix cools toward setpoint');
  assert.ok(fullBroken.at(-1)!.tempF < 38, 'full fill masks the fault');
});

test('Module 2: blocking errors prevent go-live readiness while warnings allow it', () => {
  const csv = `Cust_ID,Company,Ship Date,Qty,UOM,Buyer Email\nA-1,Acme,12/14/2026,10,cases,a@b.com`;
  const parsed = parseCsvText(csv);
  const mapping = suggestFieldMapping(parsed.headers);
  const rows = buildNormalizedRows(parsed, mapping);
  const warningsOnly = validateNormalizedRows(rows);

  assert.ok(warningsOnly.length > 0, 'mixed date/unit creates warnings');
  assert.equal(isReadyForGoLive(warningsOnly, rows.length), true);

  const withBlocking = validateNormalizedRows([
    { ...rows[0], quantity: '-5' },
  ]);
  assert.equal(isReadyForGoLive(withBlocking, 1), false);
});

test('Module 3: retry without fix fails; right fix succeeds; delivered retry stays idempotent', () => {
  const msg: ApiMessageRecord = {
    id: 'MSG-T1',
    orderId: 'ORD-T1',
    accountName: 'Test Account',
    timestamp: '2026-12-29 00:00:00',
    failureKind: 'expired_token',
    status: 'Failed',
    httpStatus: 401,
    attempts: 1,
    deliveredCount: 0,
    appliedFix: null,
    idempotencyKey: 'idem-t1',
    requestHeaders: {},
    requestBody: {},
    responseBody: {},
  };

  const failAgain = evaluateApiRetry(msg, null);
  assert.equal(failAgain.succeeded, false);
  assert.equal(failAgain.updated.deliveredCount, 0);

  const fixed = evaluateApiRetry(failAgain.updated, 'refresh_token');
  assert.equal(fixed.succeeded, true);
  assert.equal(fixed.updated.deliveredCount, 1);

  const replay = evaluateApiRetry(fixed.updated, null);
  assert.equal(replay.succeeded, true);
  assert.equal(replay.updated.deliveredCount, 1, 'never creates a second order');
});

test('Module 4: KPI totals match underlying batch rows and Pareto sums to ~100%', () => {
  const ds = generateSharedDataset(DATASET_SEED);
  const summary = computeOpsKpis(ds.batches, ds.events, ds.tanks, {
    daysWindow: 90,
    productId: 'ALL',
    tankId: 'ALL',
  });
  const sumActual = Math.round(summary.filteredBatches.reduce((s, b) => s + b.actualVolumeBbl, 0) * 10) / 10;
  assert.equal(summary.totalActualBbl, sumActual);
  if (summary.pareto.length > 0) {
    assert.ok(summary.pareto.at(-1)!.cumulativePct >= 99.5);
  }
});

test('Module 5: planner respects zero double-booking and mandatory 1-day CIP gap', () => {
  const ds = generateSharedDataset(DATASET_SEED);
  const baseline = buildProductionPlan(ds.products, ds.materials, ds.tanks, 0, 'baseline');
  assert.equal(baseline.invariants.hasDoubleBooking, false);
  assert.equal(baseline.invariants.hasCipViolation, false);

  const tankDown = buildProductionPlan(ds.products, ds.materials, ds.tanks, 20, 'tank_down');
  assert.equal(tankDown.invariants.hasDoubleBooking, false);
  assert.equal(tankDown.invariants.hasCipViolation, false);
  assert.ok(tankDown.totalUnmetBbl >= baseline.totalUnmetBbl);
});

test('Module 6: QA gate blocks missing fallback/link/unsubscribe and excludes suppressed contacts', () => {
  const ds = generateSharedDataset(DATASET_SEED);
  const aud = filterSegmentAudience(ds.customers, {
    region: 'ALL',
    segment: 'ALL',
    minOrders: 1,
    maxDaysSinceOrder: 120,
  });
  assert.ok(aud.suppressedExcluded.length > 0);
  assert.equal(aud.sendable.length + aud.suppressedExcluded.length, aud.matched.length);

  const blocked = evaluateJourneyQaGate({
    sendableCount: aud.sendable.length,
    suppressedCount: aud.suppressedExcluded.length,
    missingFirstNameCount: aud.missingFirstName.length,
    firstNameFallback: '',
    ctaUrl: 'https://foothill.example/broken-link',
    includeUnsubscribe: false,
  });
  assert.equal(blocked.canSend, false);

  const cleared = evaluateJourneyQaGate({
    sendableCount: aud.sendable.length,
    suppressedCount: aud.suppressedExcluded.length,
    missingFirstNameCount: aud.missingFirstName.length,
    firstNameFallback: 'Partner',
    ctaUrl: 'https://foothill.example/reorder',
    includeUnsubscribe: true,
  });
  assert.equal(cleared.canSend, true);
});

test('Module 7: interlocks block Fill during Clean and failed sensor forces cooling valves closed', () => {
  const tank: CellarTank = {
    id: 'FV-03',
    productName: 'Orchard Wheat',
    state: 'Clean',
    mode: 'Manual',
    fillPct: 0,
    tempF: 140,
    setpointF: 150,
    lowerValvePct: 60,
    upperValvePct: 40,
    cipValveOpen: true,
    fillValveOpen: false,
    drainValveOpen: false,
    fault: 'none',
    alarms: [],
    lastBlockReason: null,
  };

  const transition = canTransitionState(tank, 'Fill');
  assert.equal(transition.allowed, false);

  const faulted = applyTankFault(tank, 'failed_sensor');
  assert.equal(faulted.lowerValvePct, 0);
  assert.equal(faulted.upperValvePct, 0);
  assert.equal(faulted.alarms.length, 1);

  const reopenAttempt = setManualValvePct(faulted, 'lower', 80);
  assert.equal(reopenAttempt.lowerValvePct, 0);
});
