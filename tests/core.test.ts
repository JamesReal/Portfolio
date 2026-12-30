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
  evaluateLaunchReadiness,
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

test('Case File: HMI and PLC agree while partial-fill physical fault stays warm until fixed', () => {
  const halfBroken = simulateCaseFileTrend(50, false);
  const halfFixed = simulateCaseFileTrend(50, true);
  const fullBroken = simulateCaseFileTrend(95, false);

  // HMI and PLC both show commanded lower opening during partial-fill fault
  assert.ok(halfBroken[0].hmiLowerDisplay > 0);
  assert.equal(halfBroken[0].upperValveCmd, halfBroken[0].hmiLowerDisplay, 'physical upper actuator moved instead of lower');
  assert.ok(halfBroken.at(-1)!.tempF > 44, 'half-fill without fix stays warm');
  assert.ok(halfFixed.at(-1)!.tempF < 36, 'half-fill with fix cools toward setpoint');
  assert.ok(fullBroken.at(-1)!.tempF < 38, 'full fill masks the fault');
});

test('Go-Live: data validation and launch approval are evaluated separately', () => {
  const csv = `Cust_ID,Company,Ship Date,Qty,UOM,Buyer Email\nA-1,Acme,12/14/2026,10,cases,a@b.com`;
  const parsed = parseCsvText(csv);
  const mapping = suggestFieldMapping(parsed.headers);
  const rows = buildNormalizedRows(parsed, mapping);
  const warningsOnly = validateNormalizedRows(rows);

  assert.ok(warningsOnly.length > 0, 'mixed date/unit creates warnings');
  assert.equal(isReadyForGoLive(warningsOnly, rows.length), true);

  // JR-01: zero blockers with required launch task unchecked stays NOT ready
  const pendingLaunch = evaluateLaunchReadiness(warningsOnly, rows.length, [true, true, false, false]);
  assert.equal(pendingLaunch.dataReady, true);
  assert.equal(pendingLaunch.launchReady, false);
  assert.equal(pendingLaunch.remainingTasks, 2);
  assert.match(pendingLaunch.statusLabel, /Data validated · 2 launch tasks remaining/);

  const approvedLaunch = evaluateLaunchReadiness(warningsOnly, rows.length, [true, true, true, true]);
  assert.equal(approvedLaunch.launchReady, true);

  const withBlocking = validateNormalizedRows([{ ...rows[0], quantity: '-5' }]);
  const blocked = evaluateLaunchReadiness(withBlocking, 1, [true, true, true, true]);
  assert.equal(blocked.dataReady, false);
  assert.equal(blocked.launchReady, false);
});

test('Integration Debugger: tracks lastOutcomeKind, supports timeout-after-accept reconciliation, stays idempotent', () => {
  const baseMsg: ApiMessageRecord = {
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
    lastOutcomeKind: 'initial_failure',
    idempotencyKey: 'idem-t1',
    requestHeaders: {},
    requestBody: {},
    responseBody: {},
  };

  const failAgain = evaluateApiRetry(baseMsg, null);
  assert.equal(failAgain.succeeded, false);
  assert.equal(failAgain.updated.lastOutcomeKind, 'retry_failed_no_fix');
  assert.equal(failAgain.updated.deliveredCount, 0);

  const fixed = evaluateApiRetry(failAgain.updated, 'refresh_token');
  assert.equal(fixed.succeeded, true);
  assert.equal(fixed.updated.lastOutcomeKind, 'delivered_after_fix');
  assert.equal(fixed.updated.deliveredCount, 1);

  const replay = evaluateApiRetry(fixed.updated, null);
  assert.equal(replay.succeeded, true);
  assert.equal(replay.updated.lastOutcomeKind, 'idempotent_replay');
  assert.equal(replay.updated.deliveredCount, 1, 'never creates a second order');

  // Timeout after warehouse acceptance -> reconcile without duplicate
  const timedOut: ApiMessageRecord = {
    ...baseMsg,
    id: 'MSG-T2',
    orderId: 'ORD-T2',
    failureKind: 'timeout_after_accept',
    httpStatus: 504,
    warehouseAcceptedBehindTimeout: true,
  };
  const reconciled = evaluateApiRetry(timedOut, 'reconcile_by_order_ref');
  assert.equal(reconciled.succeeded, true);
  assert.equal(reconciled.updated.lastOutcomeKind, 'reconciled_existing');
  assert.equal(reconciled.updated.deliveredCount, 1);
});

test('Ops KPI: matches exact fixture without double-counting multi-event batches (JR-04)', () => {
  const fixtureBatches = [
    {
      id: 'B1',
      productId: 'ridge-lager',
      productName: 'Ridge Lager',
      tankId: 'FV-01',
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      startDay: 61,
      endDay: 70,
      plannedVolumeBbl: 100,
      actualVolumeBbl: 90,
      status: 'Completed' as const,
      onSchedule: true,
    },
    {
      id: 'B2',
      productId: 'ridge-lager',
      productName: 'Ridge Lager',
      tankId: 'FV-02',
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      startDay: 61,
      endDay: 70,
      plannedVolumeBbl: 100,
      actualVolumeBbl: 100,
      status: 'Delayed' as const,
      onSchedule: false,
    },
  ];
  const fixtureEvents = [
    { id: 'E1', tankId: 'FV-01', batchId: 'B1', type: 'Downtime' as const, category: 'Cooling Valve Fault', date: '2026-12-05', day: 65, durationHours: 1.0, note: '' },
    { id: 'E2', tankId: 'FV-01', batchId: 'B1', type: 'Downtime' as const, category: 'Cooling Valve Fault', date: '2026-12-06', day: 66, durationHours: 2.0, note: '' },
  ];

  const kpi = computeOpsKpis(fixtureBatches, fixtureEvents, [{ id: 'FV-01', name: 'FV-01', type: 'Fermenter', capacityBbl: 120, zone: 'A' }], {
    daysWindow: 30,
    productId: 'ALL',
    tankId: 'ALL',
  });

  assert.equal(kpi.yieldPct, 95);
  assert.equal(kpi.scheduleAttainmentPct, 50);
  assert.equal(kpi.totalDowntimeHours, 3);
});

test('Planner: respects zero double-booking, CIP gap, and identifies first affected batch', () => {
  const ds = generateSharedDataset(DATASET_SEED);
  const baseline = buildProductionPlan(ds.products, ds.materials, ds.tanks, 0, 'baseline');
  assert.equal(baseline.invariants.hasDoubleBooking, false);
  assert.equal(baseline.invariants.hasCipViolation, false);
  assert.ok(baseline.materials.some((m) => m.firstAffectedBatchId !== null || m.shortageDay === null));

  const tankDown = buildProductionPlan(ds.products, ds.materials, ds.tanks, 20, 'tank_down');
  assert.equal(tankDown.invariants.hasDoubleBooking, false);
  assert.equal(tankDown.invariants.hasCipViolation, false);
  assert.ok(tankDown.totalUnmetBbl >= baseline.totalUnmetBbl);
});

test('Journey QA: blocks missing fallback/link/unsubscribe and excludes suppressed contacts', () => {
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

test('Cellar Controls: interlocks block Fill during Clean and alarms distinguish active vs returned-to-normal', () => {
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

  assert.equal(canTransitionState(tank, 'Fill').allowed, false);

  const faulted = applyTankFault(tank, 'failed_sensor');
  assert.equal(faulted.lowerValvePct, 0);
  assert.equal(faulted.upperValvePct, 0);
  assert.equal(faulted.alarms[0].conditionActive, true);
  assert.equal(faulted.alarms[0].acknowledged, false);

  const reopenAttempt = setManualValvePct(faulted, 'lower', 80);
  assert.equal(reopenAttempt.lowerValvePct, 0);

  // Clearing fault sets conditionActive=false while retaining history
  const cleared = applyTankFault(faulted, 'none');
  assert.equal(cleared.alarms.length, 1);
  assert.equal(cleared.alarms[0].conditionActive, false);
});
