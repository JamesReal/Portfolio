/**
 * Pure domain logic and calculations shared across all 7 modules and unit tests.
 * Zero React or browser-DOM dependencies so `tests/core.test.ts` runs directly in Node.
 */

import type { Batch, Customer, Material, PlantEvent, Product, Tank } from '../data/seed.ts';

// ---------------------------------------------------------------------------
// Module 1: Tank-Cooling Case File
// ---------------------------------------------------------------------------

export interface CoolingPoint {
  minute: number;
  label: string;
  tempF: number;
  setpointF: number;
  upperValveCmd: number; // % open sent by PLC logic
  lowerValveCmd: number; // % open sent by PLC logic
  hmiUpperDisplay: number; // % shown on HMI
  hmiLowerDisplay: number; // % shown on HMI
}

/**
 * Generates deterministic temperature & valve trend for FV-03.
 * Matches the real diagnostic insight: BOTH the HMI and PLC report the
 * lower valve open, because a software change removed the earlier
 * compensation for physically reversed pneumatic air lines.
 * At <=55% fill the commanded lower cooling reaches the UPPER jacket
 * (headspace above the liquid line), so cooling stalls until fixed.
 */
export function simulateCaseFileTrend(
  fillPercent: number,
  fixApplied: boolean,
): CoolingPoint[] {
  const isPartialFill = fillPercent <= 55;
  const faultActive = isPartialFill && !fixApplied;
  const setpointF = 34.0;
  const points: CoolingPoint[] = [];

  let temp = 46.0;
  for (let i = 0; i <= 12; i++) {
    const minute = i * 30;
    const hour = 6 + Math.floor(minute / 60);
    const min = minute % 60;
    const label = `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`;

    const error = temp - setpointF;
    const demand = Math.max(0, Math.min(100, Math.round(error * 14)));

    // Intended cooling demand for each zone
    const commandedLower = demand;
    const commandedUpper = isPartialFill ? 0 : Math.round(demand * 0.7);

    // HMI and PLC BOTH agree on the commanded values!
    const hmiLowerDisplay = commandedLower;
    const hmiUpperDisplay = commandedUpper;

    // Physically observed jacket travel: when unfixed, reversed air lines
    // send the lower command to the upper actuator and vice versa.
    const physicalLower = fixApplied ? commandedLower : commandedUpper;
    const physicalUpper = fixApplied ? commandedUpper : commandedLower;

    points.push({
      minute,
      label,
      tempF: Math.round(temp * 10) / 10,
      setpointF,
      upperValveCmd: physicalUpper,
      lowerValveCmd: physicalLower,
      hmiUpperDisplay,
      hmiLowerDisplay,
    });

    // Thermal step: liquid only absorbs cooling from submerged jacket(s)
    const coolingPower = isPartialFill
      ? faultActive
        ? 0.05 // Upper jacket is in headspace above beer -> negligible cooling
        : physicalLower * 0.022
      : physicalLower * 0.015 + physicalUpper * 0.012;

    const ambientGain = 0.28;
    temp = Math.max(setpointF - 0.2, Math.min(52, temp - coolingPower + ambientGain));
  }

  return points;
}

// ---------------------------------------------------------------------------
// Module 2: Customer Go-Live Kit (CSV Parsing & Validation)
// ---------------------------------------------------------------------------

export interface RawCsvRow {
  rowIndex: number; // 1-based data row number
  values: string[];
}

export interface ParsedCsv {
  headers: string[];
  rows: RawCsvRow[];
}

export function parseCsvText(csvText: string): ParsedCsv {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);

  if (lines.length === 0) return { headers: [], rows: [] };

  const splitLine = (line: string): string[] => {
    const out: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  };

  const headers = splitLine(lines[0]);
  const rows = lines.slice(1).map((line, idx) => ({
    rowIndex: idx + 1,
    values: splitLine(line),
  }));

  return { headers, rows };
}

export const TARGET_FIELDS = [
  { key: 'account_id', label: 'Account ID', required: true },
  { key: 'account_name', label: 'Account Name', required: true },
  { key: 'order_date', label: 'Order Date (YYYY-MM-DD)', required: true },
  { key: 'quantity', label: 'Order Quantity', required: true },
  { key: 'unit', label: 'Unit (bbl / gal / cs)', required: true },
  { key: 'contact_email', label: 'Contact Email', required: false },
] as const;

export type TargetFieldKey = (typeof TARGET_FIELDS)[number]['key'];

export function suggestFieldMapping(headers: string[]): Record<TargetFieldKey, string> {
  const lowerHeaders = headers.map((h) => ({ raw: h, norm: h.toLowerCase().replace(/[^a-z0-9]/g, '') }));
  const findMatch = (candidates: string[]) => {
    for (const c of candidates) {
      const exact = lowerHeaders.find((h) => h.norm === c);
      if (exact) return exact.raw;
    }
    for (const c of candidates) {
      const partial = lowerHeaders.find((h) => h.norm.includes(c));
      if (partial) return partial.raw;
    }
    return '';
  };

  return {
    account_id: findMatch(['accountid', 'custid', 'customerid', 'id', 'acct']),
    account_name: findMatch(['accountname', 'customername', 'company', 'customer', 'name', 'acctname']),
    order_date: findMatch(['orderdate', 'shipdate', 'date', 'created']),
    quantity: findMatch(['quantity', 'qty', 'volume', 'amount', 'count']),
    unit: findMatch(['unit', 'uom', 'measure', 'units']),
    contact_email: findMatch(['contactemail', 'email', 'buyeremail', 'mail']),
  };
}

export interface ValidationIssue {
  rowIndex: number;
  field: TargetFieldKey;
  severity: 'blocking' | 'warning';
  message: string;
  currentValue: string;
  suggestedFix: string;
}

export interface NormalizedImportRow {
  rowIndex: number;
  account_id: string;
  account_name: string;
  order_date: string;
  quantity: string;
  unit: string;
  contact_email: string;
}

export function normalizeDateString(raw: string): { value: string; valid: boolean; wasConverted: boolean } {
  const trimmed = raw.trim();
  if (!trimmed) return { value: '', valid: false, wasConverted: false };
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return { value: trimmed, valid: true, wasConverted: false };
  }
  const mdy = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (mdy) {
    const [, m, d, y] = mdy;
    const mi = Number(m);
    const di = Number(d);
    if (mi >= 1 && mi <= 12 && di >= 1 && di <= 31) {
      return {
        value: `${y}-${String(mi).padStart(2, '0')}-${String(di).padStart(2, '0')}`,
        valid: true,
        wasConverted: true,
      };
    }
  }
  const dmyDash = trimmed.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
  if (dmyDash) {
    const months: Record<string, string> = {
      jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
      jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
    };
    const mm = months[dmyDash[2].toLowerCase()];
    if (mm) {
      return {
        value: `${dmyDash[3]}-${mm}-${String(Number(dmyDash[1])).padStart(2, '0')}`,
        valid: true,
        wasConverted: true,
      };
    }
  }
  return { value: trimmed, valid: false, wasConverted: false };
}

export function normalizeUnit(raw: string): { value: string; recognized: boolean; wasConverted: boolean } {
  const norm = raw.trim().toLowerCase();
  if (!norm) return { value: '', recognized: false, wasConverted: false };
  if (norm === 'bbl' || norm === 'barrels' || norm === 'barrel') {
    return { value: 'bbl', recognized: true, wasConverted: norm !== 'bbl' };
  }
  if (norm === 'gal' || norm === 'gallons' || norm === 'gallon') {
    return { value: 'gal', recognized: true, wasConverted: norm !== 'gal' };
  }
  if (norm === 'cs' || norm === 'case' || norm === 'cases') {
    return { value: 'cs', recognized: true, wasConverted: norm !== 'cs' };
  }
  return { value: norm, recognized: false, wasConverted: false };
}

export function buildNormalizedRows(
  parsed: ParsedCsv,
  mapping: Record<TargetFieldKey, string>,
): NormalizedImportRow[] {
  const idxFor = (key: TargetFieldKey) => parsed.headers.indexOf(mapping[key]);
  const iId = idxFor('account_id');
  const iName = idxFor('account_name');
  const iDate = idxFor('order_date');
  const iQty = idxFor('quantity');
  const iUnit = idxFor('unit');
  const iEmail = idxFor('contact_email');

  return parsed.rows.map((row) => ({
    rowIndex: row.rowIndex,
    account_id: iId >= 0 ? (row.values[iId] ?? '') : '',
    account_name: iName >= 0 ? (row.values[iName] ?? '') : '',
    order_date: iDate >= 0 ? (row.values[iDate] ?? '') : '',
    quantity: iQty >= 0 ? (row.values[iQty] ?? '') : '',
    unit: iUnit >= 0 ? (row.values[iUnit] ?? '') : '',
    contact_email: iEmail >= 0 ? (row.values[iEmail] ?? '') : '',
  }));
}

export function validateNormalizedRows(rows: NormalizedImportRow[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const seenKeys = new Map<string, number>();

  for (const row of rows) {
    if (!row.account_id.trim()) {
      issues.push({
        rowIndex: row.rowIndex,
        field: 'account_id',
        severity: 'blocking',
        message: 'Blank Account ID.',
        currentValue: '(blank)',
        suggestedFix: `ACCT-FIX-${row.rowIndex}`,
      });
    }
    if (!row.account_name.trim()) {
      issues.push({
        rowIndex: row.rowIndex,
        field: 'account_name',
        severity: 'blocking',
        message: 'Blank Account Name.',
        currentValue: '(blank)',
        suggestedFix: 'Unnamed Account (verify)',
      });
    }

    const dupKey = `${row.account_id.trim().toUpperCase()}|${normalizeDateString(row.order_date).value}`;
    if (row.account_id.trim() && seenKeys.has(dupKey)) {
      issues.push({
        rowIndex: row.rowIndex,
        field: 'account_id',
        severity: 'blocking',
        message: `Duplicate account/date record (matches row ${seenKeys.get(dupKey)}).`,
        currentValue: row.account_id,
        suggestedFix: 'REMOVE_ROW',
      });
    } else if (row.account_id.trim()) {
      seenKeys.set(dupKey, row.rowIndex);
    }

    const dCheck = normalizeDateString(row.order_date);
    if (!dCheck.valid) {
      issues.push({
        rowIndex: row.rowIndex,
        field: 'order_date',
        severity: 'blocking',
        message: 'Invalid or blank order date.',
        currentValue: row.order_date || '(blank)',
        suggestedFix: '2026-12-15',
      });
    } else if (dCheck.wasConverted) {
      issues.push({
        rowIndex: row.rowIndex,
        field: 'order_date',
        severity: 'warning',
        message: `Non-ISO date format; standardize to ${dCheck.value}.`,
        currentValue: row.order_date,
        suggestedFix: dCheck.value,
      });
    }

    const qtyNum = Number(row.quantity);
    if (!row.quantity.trim() || Number.isNaN(qtyNum) || qtyNum <= 0) {
      issues.push({
        rowIndex: row.rowIndex,
        field: 'quantity',
        severity: 'blocking',
        message: 'Quantity must be a positive number.',
        currentValue: row.quantity || '(blank)',
        suggestedFix: '10',
      });
    }

    const uCheck = normalizeUnit(row.unit);
    if (!uCheck.recognized) {
      issues.push({
        rowIndex: row.rowIndex,
        field: 'unit',
        severity: 'warning',
        message: `Unrecognized or blank unit "${row.unit || '(blank)'}"; standardize to bbl, gal, or cs.`,
        currentValue: row.unit || '(blank)',
        suggestedFix: 'cs',
      });
    } else if (uCheck.wasConverted) {
      issues.push({
        rowIndex: row.rowIndex,
        field: 'unit',
        severity: 'warning',
        message: `Mixed unit label "${row.unit}"; normalize to "${uCheck.value}".`,
        currentValue: row.unit,
        suggestedFix: uCheck.value,
      });
    }

    if (row.contact_email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.contact_email.trim())) {
      issues.push({
        rowIndex: row.rowIndex,
        field: 'contact_email',
        severity: 'warning',
        message: 'Malformed contact email address.',
        currentValue: row.contact_email,
        suggestedFix: '',
      });
    }
  }

  return issues;
}

export interface ReconciliationEntry {
  originalRow: number;
  originalId: string;
  survivorRow?: number;
  action: 'kept' | 'merged_duplicate' | 'modified' | 'proposed_review';
  hasProposedValue: boolean;
  detail: string;
}

export interface ReconciledImportResult {
  cleanedRows: NormalizedImportRow[];
  log: ReconciliationEntry[];
  mergedCount: number;
  modifiedCount: number;
  proposedCount: number;
}

/**
 * R2-01 & R2-02: Always derives output rows and cumulative reconciliation log
 * from immutable original source rows. Proposed placeholder values (e.g.
 * defaulted quantity, unit, date, or account ID) are flagged explicitly and
 * remain gated until reviewed or replaced by the user.
 */
export function buildReconciledImport(
  baseRows: NormalizedImportRow[],
  options: { fixWarnings: boolean },
): ReconciledImportResult {
  const seenKeys = new Map<string, number>();
  const cleanedRows: NormalizedImportRow[] = [];
  const log: ReconciliationEntry[] = [];

  for (const row of baseRows) {
    const changes: string[] = [];
    let hasProposedValue = false;
    const nextDate = normalizeDateString(row.order_date);
    const nextUnit = normalizeUnit(row.unit);

    let accountId = row.account_id.trim();
    if (!accountId) {
      accountId = `ACCT-FIX-${row.rowIndex}`;
      hasProposedValue = true;
      changes.push(`proposed placeholder ID ${accountId} (was blank)`);
    }

    let accountName = row.account_name.trim();
    if (!accountName) {
      accountName = 'Unnamed Account (verify)';
      hasProposedValue = true;
      changes.push('proposed placeholder account name (was blank)');
    }

    let dateStr = row.order_date.trim();
    if (!nextDate.valid) {
      dateStr = '2026-12-15';
      hasProposedValue = true;
      changes.push(`proposed date → 2026-12-15 (was "${row.order_date || 'blank'}")`);
    } else if (options.fixWarnings && nextDate.wasConverted) {
      dateStr = nextDate.value;
      changes.push(`standardized date "${row.order_date}" → ${nextDate.value}`);
    }

    const dupKey = `${accountId.toUpperCase()}|${normalizeDateString(dateStr).value}`;
    if (seenKeys.has(dupKey)) {
      const survivorRow = seenKeys.get(dupKey)!;
      log.push({
        originalRow: row.rowIndex,
        originalId: row.account_id.trim() || '(blank)',
        survivorRow,
        action: 'merged_duplicate',
        hasProposedValue: false,
        detail: `Merged duplicate of row #${survivorRow} (${accountId} on ${normalizeDateString(dateStr).value}).`,
      });
      continue;
    }
    seenKeys.set(dupKey, row.rowIndex);

    const qtyNum = Number(row.quantity);
    let qtyStr = row.quantity;
    if (!row.quantity.trim() || Number.isNaN(qtyNum) || qtyNum <= 0) {
      qtyStr = '10';
      hasProposedValue = true;
      changes.push(`proposed quantity → 10 (was "${row.quantity || 'blank'}" — verify real order quantity)`);
    }

    let unitStr = row.unit;
    if (options.fixWarnings) {
      if (nextUnit.recognized && nextUnit.wasConverted) {
        unitStr = nextUnit.value;
        changes.push(`normalized unit "${row.unit}" → ${nextUnit.value}`);
      } else if (!nextUnit.recognized) {
        unitStr = 'cs';
        hasProposedValue = true;
        changes.push(`proposed unit → cs (was "${row.unit || 'blank'}" — verify)`);
      }
    }

    let emailStr = row.contact_email.trim();
    if (options.fixWarnings && emailStr && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailStr)) {
      emailStr = '';
      changes.push(`cleared malformed optional email "${row.contact_email}"`);
    }

    log.push({
      originalRow: row.rowIndex,
      originalId: row.account_id.trim() || '(blank)',
      action: hasProposedValue ? 'proposed_review' : changes.length > 0 ? 'modified' : 'kept',
      hasProposedValue,
      detail: changes.length > 0 ? changes.join('; ') : 'Unchanged from import',
    });

    cleanedRows.push({
      rowIndex: row.rowIndex,
      account_id: accountId,
      account_name: accountName,
      order_date: dateStr,
      quantity: qtyStr,
      unit: unitStr,
      contact_email: emailStr,
    });
  }

  const mergedCount = log.filter((r) => r.action === 'merged_duplicate').length;
  const modifiedCount = log.filter((r) => r.action === 'modified' || r.action === 'proposed_review').length;
  const proposedCount = log.filter((r) => r.hasProposedValue).length;

  return { cleanedRows, log, mergedCount, modifiedCount, proposedCount };
}

export function isReadyForGoLive(issues: ValidationIssue[], rowCount: number): boolean {
  if (rowCount === 0) return false;
  return issues.every((i) => i.severity !== 'blocking');
}

export interface LaunchReadinessSummary {
  dataReady: boolean;
  blockingCount: number;
  warningCount: number;
  unresolvedProposedCount: number;
  remainingTasks: number;
  launchReady: boolean;
  statusLabel: string;
}

export function evaluateLaunchReadiness(
  issues: ValidationIssue[],
  rowCount: number,
  requiredTaskStates: boolean[],
  unresolvedProposedCount = 0,
): LaunchReadinessSummary {
  const blockingCount = issues.filter((i) => i.severity === 'blocking').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const dataReady = rowCount > 0 && blockingCount === 0 && unresolvedProposedCount === 0;
  const remainingTasks = requiredTaskStates.filter((done) => !done).length;
  const launchReady = dataReady && remainingTasks === 0;

  let statusLabel: string;
  if (rowCount === 0) {
    statusLabel = 'No rows imported';
  } else if (blockingCount > 0) {
    statusLabel = `Blocked · ${blockingCount} blocking data ${blockingCount === 1 ? 'error' : 'errors'}`;
  } else if (unresolvedProposedCount > 0) {
    statusLabel = `Review required · ${unresolvedProposedCount} proposed ${unresolvedProposedCount === 1 ? 'row' : 'rows'}`;
  } else if (remainingTasks > 0) {
    statusLabel = `Data validated · ${remainingTasks} launch ${remainingTasks === 1 ? 'task' : 'tasks'} remaining`;
  } else {
    statusLabel = warningCount > 0
      ? `Ready for go-live (${warningCount} ${warningCount === 1 ? 'warning' : 'warnings'} noted)`
      : 'Ready for go-live';
  }

  return {
    dataReady,
    blockingCount,
    warningCount,
    unresolvedProposedCount,
    remainingTasks,
    launchReady,
    statusLabel,
  };
}

// ---------------------------------------------------------------------------
// Module 3: Integration Debugger (API Retry & Idempotency Logic)
// ---------------------------------------------------------------------------

export type FailureKind =
  | 'expired_token'
  | 'missing_field'
  | 'unknown_product_code'
  | 'rate_limit'
  | 'timeout'
  | 'timeout_after_accept'
  | 'duplicate_message'
  | 'none';

export interface ApiMessageRecord {
  id: string;
  orderId: string;
  accountName: string;
  timestamp: string;
  failureKind: FailureKind;
  status: 'Delivered' | 'Failed';
  httpStatus: number;
  attempts: number;
  deliveredCount: number; // Must NEVER exceed 1 (idempotency!)
  appliedFix: string | null;
  lastOutcomeKind:
    | 'initial_failure'
    | 'retry_failed_no_fix'
    | 'retry_failed_wrong_fix'
    | 'reconciled_existing'
    | 'delivered_after_fix'
    | 'idempotent_replay'
    | 'delivered_initial';
  warehouseAcceptedBehindTimeout?: boolean;
  reconciled?: boolean;
  idempotencyKey: string;
  requestHeaders: Record<string, string>;
  requestBody: Record<string, unknown>;
  responseBody: Record<string, unknown>;
}

export interface RetryOutcome {
  updated: ApiMessageRecord;
  succeeded: boolean;
  note: string;
}

export const REQUIRED_FIX_BY_KIND: Record<FailureKind, string> = {
  expired_token: 'refresh_token',
  missing_field: 'add_ship_to_zip',
  unknown_product_code: 'map_valid_sku',
  rate_limit: 'backoff_retry',
  timeout: 'increase_timeout_retry',
  timeout_after_accept: 'reconcile_by_order_ref',
  duplicate_message: 'enforce_idempotency_key',
  none: 'none',
};

export function evaluateApiRetry(
  msg: ApiMessageRecord,
  selectedFix: string | null,
): RetryOutcome {
  // Already delivered orders are ALWAYS idempotent — never create a second order
  if (msg.status === 'Delivered' && msg.deliveredCount >= 1) {
    return {
      updated: {
        ...msg,
        attempts: msg.attempts + 1,
        httpStatus: 200,
        lastOutcomeKind: 'idempotent_replay',
        responseBody: {
          status: 'already_accepted',
          idempotentReplay: true,
          warehouseRef: `WH-${msg.orderId}`,
          idempotencyKey: msg.idempotencyKey,
          note: 'Duplicate retry recognized by Idempotency-Key; no second warehouse order created.',
        },
      },
      succeeded: true,
      note: `Order already accepted (WH-${msg.orderId}). Idempotency-Key prevented a duplicate warehouse order.`,
    };
  }

  const requiredFix = REQUIRED_FIX_BY_KIND[msg.failureKind];
  if (!selectedFix || selectedFix !== requiredFix) {
    return {
      updated: {
        ...msg,
        attempts: msg.attempts + 1,
        status: 'Failed',
        lastOutcomeKind: selectedFix ? 'retry_failed_wrong_fix' : 'retry_failed_no_fix',
        responseBody: {
          ...msg.responseBody,
          retryAttempt: msg.attempts + 1,
          error: selectedFix
            ? `Retry failed: "${selectedFix}" did not resolve ${msg.failureKind}.`
            : 'Retry failed: root cause was not resolved.',
        },
      },
      succeeded: false,
      note: selectedFix
        ? 'Selected fix did not resolve this failure mode. Check the error payload and try again.'
        : 'Retrying without applying a fix produced the same failure.',
    };
  }

  // Correct fix applied
  const updatedHeaders = { ...msg.requestHeaders };
  const updatedBody = { ...msg.requestBody };

  if (selectedFix === 'refresh_token') {
    updatedHeaders['Authorization'] = 'Bearer sim_tok_refreshed_valid';
  } else if (selectedFix === 'add_ship_to_zip') {
    updatedBody['shipToZip'] = '97401';
  } else if (selectedFix === 'map_valid_sku') {
    updatedBody['sku'] = 'FF-CI-120';
  } else if (selectedFix === 'backoff_retry') {
    updatedHeaders['X-Retry-Backoff-Ms'] = '1500';
  } else if (selectedFix === 'increase_timeout_retry') {
    updatedHeaders['X-Timeout-Ms'] = '10000';
  } else if (selectedFix === 'reconcile_by_order_ref') {
    updatedHeaders['X-Lookup-Order-Ref'] = msg.orderId;
  } else if (selectedFix === 'enforce_idempotency_key') {
    updatedHeaders['Idempotency-Key'] = msg.idempotencyKey;
  }

  const isReconciled = msg.failureKind === 'timeout_after_accept';

  return {
    updated: {
      ...msg,
      attempts: msg.attempts + 1,
      status: 'Delivered',
      httpStatus: 200,
      deliveredCount: 1, // Guaranteed single delivery
      appliedFix: selectedFix,
      reconciled: isReconciled || msg.reconciled,
      lastOutcomeKind: isReconciled ? 'reconciled_existing' : 'delivered_after_fix',
      requestHeaders: updatedHeaders,
      requestBody: updatedBody,
      responseBody: {
        status: isReconciled || msg.failureKind === 'duplicate_message' ? 'already_accepted' : 'newly_delivered',
        warehouseRef: `WH-${msg.orderId}`,
        idempotencyKey: msg.idempotencyKey,
        duplicatePrevented: isReconciled || msg.failureKind === 'duplicate_message',
      },
    },
    succeeded: true,
    note: isReconciled
      ? `Reconciled by order reference: warehouse already accepted ${msg.orderId} as WH-${msg.orderId}. Safe—no replay needed.`
      : msg.failureKind === 'duplicate_message'
        ? `Matched existing Idempotency-Key. Confirmed single delivery (WH-${msg.orderId}) with zero duplicates.`
        : `Fix applied (${selectedFix}). Simulated warehouse accepted ${msg.orderId} as WH-${msg.orderId}.`,
  };
}

// ---------------------------------------------------------------------------
// Module 4: Ops KPI Dashboard
// ---------------------------------------------------------------------------

export const KPI_CUTOFF_DAY = 89; // 2026-12-29 in shared synthetic dataset

export interface KpiFilters {
  daysWindow: 30 | 60 | 90;
  productId: string; // 'ALL' or product id
  tankId: string; // 'ALL' or tank id
  cutoffDay?: number; // Defaults to KPI_CUTOFF_DAY (89 = Dec 29, 2026)
}

export interface ParetoItem {
  category: string;
  hours: number;
  count: number;
  sharePct: number;
  cumulativePct: number;
}

export interface OpsKpiSummary {
  cutoffDay: number;
  filteredBatches: Batch[];
  completedBatches: Batch[]; // Finished on or before cutoff -> Yield
  dueBatches: Batch[]; // Planned/due on or before cutoff (overdue open = miss) -> Attainment
  wipBatches: Batch[]; // Open / In Progress or due after cutoff (shown separately)
  overdueOpenCount: number;
  filteredEvents: PlantEvent[];
  downtimeEvents: PlantEvent[];
  totalPlannedBbl: number;
  totalActualBbl: number;
  yieldPct: number | null;
  totalDowntimeHours: number;
  scheduleAttainmentPct: number | null;
  onScheduleCount: number;
  tankUtilizationPct: number;
  occupiedTankDays: number;
  pareto: ParetoItem[];
  recommendation: {
    largestLoss: string;
    evidence: string;
    proposedTest: string;
  };
}

/**
 * R2-03: Enforces strict per-metric eligibility anchored to cutoffDay:
 * - Finished Yield uses completed batches with endDay <= cutoffDay (null if none).
 * - Delivery / Schedule Attainment uses batches due by cutoffDay (overdue unfinished
 *   batches count as misses; future open batches excluded; null if none due).
 * - Work in progress is reported separately.
 * - Tank occupancy clips strictly to [minDay, cutoffDay + 1].
 */
export function computeOpsKpis(
  batches: Batch[],
  events: PlantEvent[],
  tanks: Tank[],
  filters: KpiFilters,
): OpsKpiSummary {
  const cutoffDay = filters.cutoffDay ?? KPI_CUTOFF_DAY;
  const intervalEnd = cutoffDay + 1; // exclusive end of cutoff date (90 when cutoffDay = 89)
  const minDay = Math.max(0, intervalEnd - filters.daysWindow);

  const filteredBatches = batches.filter((b) => {
    // Must overlap the [minDay, intervalEnd) reporting interval
    if (b.endDay < minDay || b.startDay >= intervalEnd) return false;
    if (filters.productId !== 'ALL' && b.productId !== filters.productId) return false;
    if (filters.tankId !== 'ALL' && b.tankId !== filters.tankId) return false;
    return true;
  });

  const completedBatches = filteredBatches.filter(
    (b) => (b.status === 'Completed' || b.status === 'Delayed') && b.endDay <= cutoffDay,
  );
  const dueBatches = filteredBatches.filter((b) => b.endDay <= cutoffDay);
  const wipBatches = filteredBatches.filter(
    (b) => b.status === 'In Progress' || b.status === 'Planned' || b.endDay > cutoffDay,
  );
  const overdueOpenCount = dueBatches.filter(
    (b) => b.status === 'In Progress' || b.status === 'Planned',
  ).length;

  const batchIds = new Set(filteredBatches.map((b) => b.id));
  const filteredEvents = events.filter(
    (ev) => batchIds.has(ev.batchId) && ev.day >= minDay && ev.day <= cutoffDay,
  );
  const downtimeEvents = filteredEvents.filter((ev) => ev.type === 'Downtime');

  const totalPlannedBbl =
    Math.round(completedBatches.reduce((sum, b) => sum + b.plannedVolumeBbl, 0) * 10) / 10;
  const totalActualBbl =
    Math.round(completedBatches.reduce((sum, b) => sum + b.actualVolumeBbl, 0) * 10) / 10;

  const yieldPct =
    completedBatches.length > 0 && totalPlannedBbl > 0
      ? Math.round((totalActualBbl / totalPlannedBbl) * 1000) / 10
      : null;

  const totalDowntimeHours =
    Math.round(downtimeEvents.reduce((sum, e) => sum + e.durationHours, 0) * 10) / 10;

  const onScheduleCount = dueBatches.filter(
    (b) => (b.status === 'Completed' || b.status === 'Delayed') && b.onSchedule,
  ).length;
  const scheduleAttainmentPct =
    dueBatches.length > 0
      ? Math.round((onScheduleCount / dueBatches.length) * 1000) / 10
      : null;

  const activeTankCount = filters.tankId === 'ALL' ? tanks.length : 1;
  const availableTankDays = activeTankCount * filters.daysWindow;
  const occupiedTankDays = filteredBatches.reduce((sum, b) => {
    const start = Math.max(b.startDay, minDay);
    const end = Math.min(intervalEnd, b.endDay);
    return sum + Math.max(0, end - start);
  }, 0);

  const tankUtilizationPct =
    availableTankDays > 0 ? Math.round((occupiedTankDays / availableTankDays) * 1000) / 10 : 0;

  // Build Downtime Pareto
  const grouped = new Map<string, { hours: number; count: number }>();
  for (const ev of downtimeEvents) {
    const prev = grouped.get(ev.category) ?? { hours: 0, count: 0 };
    grouped.set(ev.category, {
      hours: Math.round((prev.hours + ev.durationHours) * 10) / 10,
      count: prev.count + 1,
    });
  }

  const sorted = Array.from(grouped.entries()).sort((a, b) => b[1].hours - a[1].hours);
  let cumulative = 0;
  const pareto: ParetoItem[] = sorted.map(([category, info]) => {
    const sharePct = totalDowntimeHours > 0 ? Math.round((info.hours / totalDowntimeHours) * 1000) / 10 : 0;
    cumulative = Math.min(100, Math.round((cumulative + sharePct) * 10) / 10);
    return {
      category,
      hours: info.hours,
      count: info.count,
      sharePct,
      cumulativePct: cumulative,
    };
  });

  // Rule-based recommendation derived directly from filtered results
  const top = pareto[0];
  let recommendation: OpsKpiSummary['recommendation'];
  const batchWord = filteredBatches.length === 1 ? 'batch' : 'batches';

  if (!top) {
    recommendation = {
      largestLoss: 'No downtime logged in current filter window',
      evidence: `${filteredBatches.length} ${batchWord} selected with ${totalDowntimeHours.toFixed(1)} downtime hours.`,
      proposedTest: 'Widen the date window or clear tank/product filters to compare loss drivers.',
    };
  } else if (top.category === 'Cooling Valve Fault') {
    recommendation = {
      largestLoss: `${top.category} (${top.hours.toFixed(1)} hrs, ${top.sharePct}% of downtime)`,
      evidence: `${top.count} ${top.count === 1 ? 'event' : 'events'} recorded across the filtered window. Check FV-03 partial-fill runs first.`,
      proposedTest: 'Audit PLC-to-HMI cooling valve expressions and run a 2-hour partial-fill step test.',
    };
  } else if (top.category === 'CIP Changeover Overrun') {
    recommendation = {
      largestLoss: `${top.category} (${top.hours.toFixed(1)} hrs, ${top.sharePct}% of downtime)`,
      evidence: `${top.count} ${top.count === 1 ? 'changeover' : 'changeovers'} ran past target duration across ${filteredBatches.length} ${batchWord}.`,
      proposedTest: 'Time caustic/rinse phases on the next 3 turnarounds and sequence like-products together.',
    };
  } else if (top.category === 'Canning Line Jam') {
    recommendation = {
      largestLoss: `${top.category} (${top.hours.toFixed(1)} hrs, ${top.sharePct}% of downtime)`,
      evidence: `${top.count} ${top.count === 1 ? 'stoppage' : 'stoppages'} accounted for ${top.sharePct}% of filtered downtime.`,
      proposedTest: 'Log jam location (depal, filler, seamer) for 1 week and adjust guide-rail clearance.',
    };
  } else {
    recommendation = {
      largestLoss: `${top.category} (${top.hours.toFixed(1)} hrs, ${top.sharePct}% of downtime)`,
      evidence: `${top.count} ${top.count === 1 ? 'occurrence' : 'occurrences'} totaling ${top.hours.toFixed(1)} hrs in the selected slice.`,
      proposedTest: 'Pair an operator checklist with sensor drift limits and review after 5 batches.',
    };
  }

  return {
    cutoffDay,
    filteredBatches,
    completedBatches,
    dueBatches,
    wipBatches,
    overdueOpenCount,
    filteredEvents,
    downtimeEvents,
    totalPlannedBbl,
    totalActualBbl,
    yieldPct,
    totalDowntimeHours,
    scheduleAttainmentPct,
    onScheduleCount,
    tankUtilizationPct,
    occupiedTankDays,
    pareto,
    recommendation,
  };
}

// ---------------------------------------------------------------------------
// Module 5: Demand-to-Production Planner
// ---------------------------------------------------------------------------

export type PlannerScenario = 'baseline' | 'tank_down' | 'late_hops' | 'ipa_spike';

export interface ScheduledTankBatch {
  id: string;
  tankId: string;
  productId: string;
  productName: string;
  startDay: number; // 0..83 (12 weeks = 84 days)
  endDay: number; // exclusive batch end
  cipEndDay: number; // endDay + 1 cleaning gap day
  volumeBbl: number;
}

export type ShortageClass =
  | 'adequate'
  | 'early_insufficient'
  | 'late_sufficient'
  | 'late_insufficient';

export interface MaterialProjection {
  materialId: string;
  name: string;
  unit: string;
  startingStock: number;
  effectiveLeadTimeDays: number;
  replenishmentDay: number;
  replenishmentQty: number;
  totalRequired: number;
  endingBalance: number;
  shortageDay: number | null; // day index (0..83) when balance drops < 0
  immediateDeficit: number; // shortfall amount on the first shortage day
  shortageQty: number; // total horizon deficit (peak negative balance)
  shortageClass: ShortageClass;
  firstAffectedBatchId: string | null;
  recoveryAction: string;
}

export interface PlannerResult {
  horizonDays: number;
  availableTanks: string[];
  disabledTank: string | null;
  demandByProduct: Array<{
    productId: string;
    productName: string;
    demandBbl: number;
    scheduledBbl: number;
    unmetBbl: number;
  }>;
  totalDemandBbl: number;
  totalScheduledBbl: number;
  totalUnmetBbl: number;
  schedule: ScheduledTankBatch[];
  materials: MaterialProjection[];
  invariants: {
    hasDoubleBooking: boolean;
    hasCipViolation: boolean;
  };
}

export function buildProductionPlan(
  products: Product[],
  materials: Material[],
  tanks: Tank[],
  upliftPct: number,
  scenario: PlannerScenario,
): PlannerResult {
  const horizonDays = 84; // 12 weeks
  const disabledTank = scenario === 'tank_down' ? 'FV-03' : null;
  const fermenters = tanks.filter((t) => t.type === 'Fermenter' && t.id !== disabledTank);
  const availableTankIds = fermenters.map((t) => t.id);

  // Calculate 12-week demand per product
  const demandTargets = products.map((p) => {
    const spikeMult = scenario === 'ipa_spike' && p.id === 'canal-ipa' ? 1.4 : 1.0;
    const upliftMult = 1 + upliftPct / 100;
    const demandBbl = Math.round(p.baseWeeklyDemandBbl * 12 * upliftMult * spikeMult);
    return { product: p, demandBbl, remainingBbl: demandBbl };
  });

  // Track next available day per tank (ensuring zero double booking + 1-day CIP gap)
  const nextFreeDay = new Map<string, number>();
  for (const t of fermenters) nextFreeDay.set(t.id, 0);

  const schedule: ScheduledTankBatch[] = [];
  let seq = 1;

  // Greedy earliest-finish assignment honoring 1-day CIP cleaning gap after every batch
  let madeProgress = true;
  while (madeProgress) {
    madeProgress = false;
    // Prioritize product with highest remaining demand
    demandTargets.sort((a, b) => b.remainingBbl - a.remainingBbl);
    const target = demandTargets.find((d) => d.remainingBbl >= 60);
    if (!target) break;

    // Pick fermenter available earliest
    let bestTankId = availableTankIds[0];
    let bestStart = nextFreeDay.get(bestTankId) ?? 0;
    for (const tid of availableTankIds) {
      const candidate = nextFreeDay.get(tid) ?? 0;
      if (candidate < bestStart) {
        bestStart = candidate;
        bestTankId = tid;
      }
    }

    const cycleDays = target.product.fermentDays + target.product.crashDays;
    if (bestStart + cycleDays > horizonDays) {
      // Cannot fit this product's batch inside 12-week horizon — try shorter products
      let fitFound = false;
      for (const alt of demandTargets) {
        if (alt.remainingBbl < 60) continue;
        const altCycle = alt.product.fermentDays + alt.product.crashDays;
        if (bestStart + altCycle <= horizonDays) {
          const volume = Math.min(120, alt.remainingBbl);
          schedule.push({
            id: `PLAN-${String(seq++).padStart(3, '0')}`,
            tankId: bestTankId,
            productId: alt.product.id,
            productName: alt.product.name,
            startDay: bestStart,
            endDay: bestStart + altCycle,
            cipEndDay: bestStart + altCycle + 1,
            volumeBbl: volume,
          });
          nextFreeDay.set(bestTankId, bestStart + altCycle + 1); // +1 day mandatory CIP gap
          alt.remainingBbl -= volume;
          fitFound = true;
          madeProgress = true;
          break;
        }
      }
      if (!fitFound) break;
      continue;
    }

    const volume = Math.min(120, target.remainingBbl);
    schedule.push({
      id: `PLAN-${String(seq++).padStart(3, '0')}`,
      tankId: bestTankId,
      productId: target.product.id,
      productName: target.product.name,
      startDay: bestStart,
      endDay: bestStart + cycleDays,
      cipEndDay: bestStart + cycleDays + 1,
      volumeBbl: volume,
    });
    nextFreeDay.set(bestTankId, bestStart + cycleDays + 1); // Mandatory 1-day CIP cleaning gap
    target.remainingBbl -= volume;
    madeProgress = true;
  }

  // Build demand vs scheduled summary (keep original product order)
  const demandByProduct = products.map((p) => {
    const entry = demandTargets.find((d) => d.product.id === p.id)!;
    const scheduledBbl = schedule
      .filter((s) => s.productId === p.id)
      .reduce((acc, s) => acc + s.volumeBbl, 0);
    return {
      productId: p.id,
      productName: p.name,
      demandBbl: entry.demandBbl,
      scheduledBbl,
      unmetBbl: Math.max(0, entry.demandBbl - scheduledBbl),
    };
  });

  // Project materials day-by-day based on batch start days and lead times
  const bomKeyByMat: Record<string, keyof Product['bom']> = {
    'MAT-MALT': 'maltLbs',
    'MAT-HOPS': 'hopsLbs',
    'MAT-YEAST': 'yeastUnits',
    'MAT-CANS': 'cans',
    'MAT-LIDS': 'lids',
  };

  const productById = new Map(products.map((p) => [p.id, p]));
  const materialProjections: MaterialProjection[] = materials.map((mat) => {
    const effectiveLeadTimeDays =
      scenario === 'late_hops' && mat.id === 'MAT-HOPS'
        ? mat.leadTimeDays + 14
        : mat.leadTimeDays;
    const bomKey = bomKeyByMat[mat.id];

    let running = mat.stockOnHand;
    let totalRequired = 0;
    let shortageDay: number | null = null;
    let immediateDeficit = 0;
    let firstAffectedBatchId: string | null = null;
    let peakDeficit = 0;

    // Order arriving after effectiveLeadTimeDays covers replenishment unless delayed
    const replenishmentDay = effectiveLeadTimeDays;
    const replenishmentQty = Math.round(mat.reorderPoint * 1.4);

    for (let day = 0; day < horizonDays; day++) {
      if (day === replenishmentDay) {
        running += replenishmentQty;
      }

      const dayBatches = schedule.filter((s) => s.startDay === day);
      for (const b of dayBatches) {
        const prod = productById.get(b.productId);
        if (!prod || !bomKey) continue;
        const req = Math.round(prod.bom[bomKey] * b.volumeBbl);
        totalRequired += req;
        running -= req;
        if (running < 0 && firstAffectedBatchId === null) {
          firstAffectedBatchId = b.id;
        }
      }

      if (running < 0) {
        if (shortageDay === null) {
          shortageDay = day;
          immediateDeficit = Math.abs(running);
        }
        if (Math.abs(running) > peakDeficit) peakDeficit = Math.abs(running);
      }
    }

    // R2-07: Distinguish early-insufficient (receipt already arrived!) vs late-sufficient vs late-insufficient
    let shortageClass: ShortageClass = 'adequate';
    let recoveryAction = 'Covered across the 12-week tank capacity plan.';

    if (shortageDay !== null) {
      if (replenishmentDay <= shortageDay) {
        // Receipt already arrived on or before the shortfall — expediting that receipt cannot fix depletion!
        shortageClass = 'early_insufficient';
        recoveryAction = `Receipt already arrived day ${replenishmentDay + 1} (+${replenishmentQty.toLocaleString()} ${mat.unit}). Need ${immediateDeficit.toLocaleString()} ${mat.unit} more by day ${shortageDay + 1} (${peakDeficit.toLocaleString()} ${mat.unit} total horizon gap), or defer ${firstAffectedBatchId ?? 'affected batch'}.`;
      } else {
        // Receipt arrives after the first shortfall — check whether moving it earlier eliminates the gap
        let runningIfMoved = mat.stockOnHand;
        let stillShort = false;
        let maxDeficitIfMoved = 0;
        for (let day = 0; day < horizonDays; day++) {
          if (day === shortageDay) runningIfMoved += replenishmentQty;
          const dayBatches = schedule.filter((s) => s.startDay === day);
          for (const b of dayBatches) {
            const prod = productById.get(b.productId);
            if (!prod || !bomKey) continue;
            runningIfMoved -= Math.round(prod.bom[bomKey] * b.volumeBbl);
          }
          if (runningIfMoved < 0) {
            stillShort = true;
            if (Math.abs(runningIfMoved) > maxDeficitIfMoved) maxDeficitIfMoved = Math.abs(runningIfMoved);
          }
        }
        if (!stillShort) {
          shortageClass = 'late_sufficient';
          recoveryAction = `Receipt arrives late (day ${replenishmentDay + 1} vs shortfall day ${shortageDay + 1}). Moving that receipt to day ${shortageDay + 1} covers the ${immediateDeficit.toLocaleString()} ${mat.unit} gap (first hit: ${firstAffectedBatchId ?? 'batch'}).`;
        } else {
          shortageClass = 'late_insufficient';
          recoveryAction = `Receipt arrives late (day ${replenishmentDay + 1} vs shortfall day ${shortageDay + 1}). Moving it earlier covers part of the gap, but ${maxDeficitIfMoved.toLocaleString()} ${mat.unit} additional supply is still needed over 12 weeks (first hit: ${firstAffectedBatchId ?? 'batch'}).`;
        }
      }
    }

    return {
      materialId: mat.id,
      name: mat.name,
      unit: mat.unit,
      startingStock: mat.stockOnHand,
      effectiveLeadTimeDays,
      replenishmentDay,
      replenishmentQty,
      totalRequired,
      endingBalance: running,
      shortageDay,
      immediateDeficit,
      shortageQty: peakDeficit,
      shortageClass,
      firstAffectedBatchId,
      recoveryAction,
    };
  });

  // Explicit invariant checks: zero double-booking & >= 1 day CIP gap
  let hasDoubleBooking = false;
  let hasCipViolation = false;
  for (const tid of availableTankIds) {
    const tankBatches = schedule
      .filter((s) => s.tankId === tid)
      .sort((a, b) => a.startDay - b.startDay);
    for (let i = 1; i < tankBatches.length; i++) {
      const prev = tankBatches[i - 1];
      const curr = tankBatches[i];
      if (curr.startDay < prev.endDay) hasDoubleBooking = true;
      if (curr.startDay < prev.endDay + 1) hasCipViolation = true;
    }
  }

  return {
    horizonDays,
    availableTanks: availableTankIds,
    disabledTank,
    demandByProduct,
    totalDemandBbl: demandByProduct.reduce((s, d) => s + d.demandBbl, 0),
    totalScheduledBbl: demandByProduct.reduce((s, d) => s + d.scheduledBbl, 0),
    totalUnmetBbl: demandByProduct.reduce((s, d) => s + d.unmetBbl, 0),
    schedule,
    materials: materialProjections,
    invariants: { hasDoubleBooking, hasCipViolation },
  };
}

// ---------------------------------------------------------------------------
// Module 6: Automated Journey with QA Gate
// ---------------------------------------------------------------------------

export interface SegmentCriteria {
  region: string; // 'ALL' or region
  segment: string; // 'ALL' or segment
  minOrders: number;
  maxDaysSinceOrder: number;
}

export interface JourneyQaCheck {
  id: string;
  label: string;
  blocking: boolean;
  passed: boolean;
  detail: string;
}

export function filterSegmentAudience(customers: Customer[], criteria: SegmentCriteria) {
  const matched = customers.filter((c) => {
    if (criteria.region !== 'ALL' && c.region !== criteria.region) return false;
    if (criteria.segment !== 'ALL' && c.segment !== criteria.segment) return false;
    if (c.totalOrders < criteria.minOrders) return false;
    if (c.daysSinceLastOrder > criteria.maxDaysSinceOrder) return false;
    return true;
  });

  const suppressedExcluded = matched.filter((c) => c.suppressed);
  const sendable = matched.filter((c) => !c.suppressed);
  const missingFirstName = sendable.filter((c) => !c.contactFirstName.trim());

  return { matched, sendable, suppressedExcluded, missingFirstName };
}

export interface QaGateInput {
  sendableCount: number;
  suppressedCount: number;
  missingFirstNameCount: number;
  firstNameFallback: string;
  ctaUrl: string;
  includeUnsubscribe: boolean;
}

export function evaluateJourneyQaGate(input: QaGateInput): {
  checks: JourneyQaCheck[];
  canSend: boolean;
  smallSampleFlag: boolean;
} {
  const hasValidUrl = /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/i.test(input.ctaUrl.trim());
  const isBrokenSampleLink = input.ctaUrl.includes('broken-link') || input.ctaUrl.includes('localhost');
  const fallbackOk = input.missingFirstNameCount === 0 || input.firstNameFallback.trim().length > 0;

  const checks: JourneyQaCheck[] = [
    {
      id: 'fallback',
      label: 'Personalization fallback values',
      blocking: true,
      passed: fallbackOk,
      detail: fallbackOk
        ? input.missingFirstNameCount > 0
          ? `${input.missingFirstNameCount} contacts missing first_name will receive "${input.firstNameFallback}".`
          : 'All contacts in segment have first_name populated.'
        : `${input.missingFirstNameCount} contacts are missing first_name and no fallback is set.`,
    },
    {
      id: 'link',
      label: 'CTA link validation',
      blocking: true,
      passed: hasValidUrl && !isBrokenSampleLink,
      detail:
        hasValidUrl && !isBrokenSampleLink
          ? `URL passes syntax check (${input.ctaUrl}).`
          : 'CTA URL is missing, broken, or not a valid https:// address.',
    },
    {
      id: 'unsubscribe',
      label: 'Unsubscribe link present',
      blocking: true,
      passed: input.includeUnsubscribe,
      detail: input.includeUnsubscribe
        ? 'Footer includes mandatory one-click unsubscribe link.'
        : 'Unsubscribe link is disabled. Campaigns cannot send without it.',
    },
    {
      id: 'suppression',
      label: 'Suppressed contacts excluded',
      blocking: true,
      passed: true,
      detail: `${input.suppressedCount} suppressed contacts are automatically removed before send.`,
    },
    {
      id: 'sample_size',
      label: 'Audience sample size',
      blocking: false,
      passed: input.sendableCount >= 100,
      detail:
        input.sendableCount >= 100
          ? `${input.sendableCount} sendable contacts meets baseline A/B sample target.`
          : `Small sample (${input.sendableCount} contacts < 100). Treat A/B differences as directional only.`,
    },
  ];

  const canSend = input.sendableCount > 0 && checks.filter((c) => c.blocking).every((c) => c.passed);
  const smallSampleFlag = input.sendableCount < 100;

  return { checks, canSend, smallSampleFlag };
}

// ---------------------------------------------------------------------------
// Module 7: Tank Cellar Controls Demo (Interlocks & Fault Fail-Safe)
// ---------------------------------------------------------------------------

export type TankSequenceState = 'Idle' | 'Fill' | 'Ferment' | 'Crash Cool' | 'Empty' | 'Clean';

export type TankFault =
  | 'none'
  | 'stuck_valve'
  | 'failed_sensor'
  | 'reversed_signal'
  | 'lost_comm';

export interface TankAlarmRecord {
  id: string;
  fault: Exclude<TankFault, 'none'>;
  text: string;
  nextCheck: string;
  conditionActive: boolean; // True while fault persists in PLC/field
  acknowledged: boolean; // Operator acknowledged the alarm
  timestamp: string;
}

export interface CellarTank {
  id: string;
  productName: string;
  state: TankSequenceState;
  mode: 'Auto' | 'Manual';
  fillPct: number;
  tempF: number;
  setpointF: number;
  lowerValvePct: number;
  upperValvePct: number;
  cipValveOpen: boolean;
  fillValveOpen: boolean;
  drainValveOpen: boolean;
  fault: TankFault;
  alarms: TankAlarmRecord[];
  lastBlockReason: string | null;
}

export function canTransitionState(
  tank: CellarTank,
  nextState: TankSequenceState,
): { allowed: boolean; reason: string } {
  if (tank.fault === 'lost_comm') {
    return { allowed: false, reason: 'Blocked: Communication lost with PLC. Restore comms first.' };
  }
  if (tank.state === 'Clean' && nextState === 'Fill') {
    return { allowed: false, reason: 'Interlock IL-01: Cannot open Fill during active Clean (CIP) cycle.' };
  }
  if (tank.state === 'Ferment' && nextState === 'Empty') {
    return { allowed: false, reason: 'Interlock IL-02: Cannot Empty directly from Ferment; Crash Cool or verify first.' };
  }
  if (tank.state === 'Fill' && nextState === 'Clean') {
    return { allowed: false, reason: 'Interlock IL-03: Tank contains product; Empty before entering Clean.' };
  }
  return { allowed: true, reason: `Transitioned to ${nextState}.` };
}

export function applyTankFault(tank: CellarTank, fault: TankFault): CellarTank {
  // Clearing fault marks any previously active condition as returned-to-normal (history preserved!)
  if (fault === 'none') {
    return {
      ...tank,
      fault: 'none',
      alarms: tank.alarms.map((a) => ({ ...a, conditionActive: false })),
      lastBlockReason: null,
    };
  }

  const alarmMeta: Record<Exclude<TankFault, 'none'>, { text: string; nextCheck: string }> = {
    stuck_valve: {
      text: `${tank.id}: Lower glycol valve stuck at current position.`,
      nextCheck: 'Verify instrument air supply and inspect actuator stem travel in the cellar.',
    },
    failed_sensor: {
      text: `${tank.id}: RTD temperature sensor failed — cooling valves forced CLOSED (fail-safe).`,
      nextCheck: 'Cross-check tank temperature with a handheld calibrated probe before resuming Auto.',
    },
    reversed_signal: {
      text: `${tank.id}: Cooling command reversed between upper and lower jackets.`,
      nextCheck: 'Compare requested zone command with physical jacket frost/stroke at the tank manifold.',
    },
    lost_comm: {
      text: `${tank.id}: PLC communication timeout; remote commands inhibited.`,
      nextCheck: 'Confirm network link and local panel status; do not assume valve position remotely.',
    },
  };

  // Mark prior fault conditions returned-to-normal if transitioning to a different fault
  const updatedExisting = tank.alarms.map((a) =>
    a.fault === fault ? a : { ...a, conditionActive: false },
  );
  const existingIdx = updatedExisting.findIndex((a) => a.fault === fault);
  const ts = new Date().toISOString().slice(11, 19);

  let alarms: TankAlarmRecord[];
  if (existingIdx >= 0) {
    alarms = updatedExisting.map((a, idx) =>
      idx === existingIdx ? { ...a, conditionActive: true, acknowledged: false, timestamp: ts } : a,
    );
  } else {
    alarms = [
      {
        id: `ALM-${tank.id}-${fault}`,
        fault,
        text: alarmMeta[fault].text,
        nextCheck: alarmMeta[fault].nextCheck,
        conditionActive: true,
        acknowledged: false,
        timestamp: ts,
      },
      ...updatedExisting,
    ];
  }

  // CRITICAL SAFETY RULE: Failed sensor ALWAYS forces cooling valves closed!
  if (fault === 'failed_sensor') {
    return {
      ...tank,
      fault,
      lowerValvePct: 0,
      upperValvePct: 0,
      alarms,
      lastBlockReason: 'Fail-safe active: RTD sensor signal out of range, cooling valves forced to 0%.',
    };
  }

  return {
    ...tank,
    fault,
    alarms,
    lastBlockReason: null,
  };
}

export function setManualValvePct(
  tank: CellarTank,
  which: 'lower' | 'upper',
  targetPct: number,
): CellarTank {
  if (tank.fault === 'lost_comm') {
    return { ...tank, lastBlockReason: 'Blocked: PLC communication lost.' };
  }
  if (tank.fault === 'failed_sensor' && targetPct > 0) {
    return {
      ...tank,
      lowerValvePct: 0,
      upperValvePct: 0,
      lastBlockReason: 'Interlock IL-04: Cannot open cooling valve while RTD temperature sensor is failed.',
    };
  }
  if (tank.fault === 'stuck_valve' && which === 'lower') {
    return { ...tank, lastBlockReason: 'Fault active: Lower valve mechanically stuck; output ignored.' };
  }

  const clamped = Math.max(0, Math.min(100, Math.round(targetPct)));
  if (which === 'lower') {
    return { ...tank, lowerValvePct: clamped, lastBlockReason: null };
  }
  return { ...tank, upperValvePct: clamped, lastBlockReason: null };
}

export function setTankMode(
  tank: CellarTank,
  mode: 'Auto' | 'Manual',
): CellarTank {
  if (tank.fault === 'lost_comm') {
    return {
      ...tank,
      lastBlockReason: 'Blocked: Communication lost with PLC. Mode changes are inhibited until comms return.',
    };
  }
  return { ...tank, mode, lastBlockReason: null };
}

export function setTankSetpoint(
  tank: CellarTank,
  setpointF: number,
): CellarTank {
  if (tank.fault === 'lost_comm') {
    return {
      ...tank,
      lastBlockReason: 'Blocked: Communication lost with PLC. Setpoint changes are inhibited until comms return.',
    };
  }
  const clamped = Math.max(32, Math.min(68, Math.round(setpointF * 2) / 2));
  return { ...tank, setpointF: clamped, lastBlockReason: null };
}
