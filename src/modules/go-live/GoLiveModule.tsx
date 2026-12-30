import { useMemo, useState, type ChangeEvent } from 'react';
import { CheckSquare, Download, FileSpreadsheet, Upload, Wand2 } from 'lucide-react';
import { ModuleShell, type ShellTab } from '../../components/ModuleShell.tsx';
import { StatusLabel } from '../../components/StatusLabel.tsx';
import { PORTFOLIO_MODULES } from '../../data/modules.ts';
import {
  TARGET_FIELDS,
  buildNormalizedRows,
  isReadyForGoLive,
  normalizeDateString,
  normalizeUnit,
  parseCsvText,
  suggestFieldMapping,
  validateNormalizedRows,
  type NormalizedImportRow,
  type TargetFieldKey,
} from '../../lib/core.ts';

const MESSY_SAMPLE_CSV = `Cust_ID,Company,Ship Date,Qty,UOM,Buyer Email
ACCT-1001,Cedar Taproom,12/14/2026,24,cases,maya@cedar.example
ACCT-1002,Mill Bottles,2026-12-15,12,cs,jordan@mill.example
ACCT-1001,Cedar Taproom,2026-12-14,24,cs,maya@cedar.example
ACCT-1003,,15-Dec-2026,8,barrels,elena@riverbend.example
ACCT-1004,Copper Market,not-a-date,15,gallons,devon@copper.example
ACCT-1005,Pine Provisions,2026-12-16,-5,bx,caleb@pine.example
,Summit Public House,12/17/2026,18,cs,bad-email-format
ACCT-1007,Harbor Cellars,2026-12-18,30,gal,hannah@harbor.example`;

type GoLiveStep = 'discovery' | 'import' | 'mapping' | 'validation' | 'readiness';

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

interface GoLiveModuleProps {
  onBackToPortfolio: () => void;
}

export function GoLiveModule({ onBackToPortfolio }: GoLiveModuleProps) {
  const meta = PORTFOLIO_MODULES.find((m) => m.id === 'go-live')!;
  const [shellTab, setShellTab] = useState<ShellTab>('overview');
  const [step, setStep] = useState<GoLiveStep>('discovery');

  // Discovery scope
  const [customerName, setCustomerName] = useState('Foothill Regional Pilot');
  const [erpSystem, setErpSystem] = useState('NetSuite / Standard CSV');
  const [warehouses, setWarehouses] = useState(2);
  const [goLiveDate, setGoLiveDate] = useState('2027-01-18');
  const [scopeOrders, setScopeOrders] = useState(true);
  const [scopeInventory, setScopeInventory] = useState(true);
  const [scopePricing, setScopePricing] = useState(false);

  // CSV state (never leaves browser)
  const [csvText, setCsvText] = useState(MESSY_SAMPLE_CSV);
  const [sourceLabel, setSourceLabel] = useState('Built-in messy sample (8 rows)');
  const parsed = useMemo(() => parseCsvText(csvText), [csvText]);
  const [mapping, setMapping] = useState<Record<TargetFieldKey, string>>(() =>
    suggestFieldMapping(parseCsvText(MESSY_SAMPLE_CSV).headers),
  );
  const [manualRows, setManualRows] = useState<NormalizedImportRow[] | null>(null);

  const normalizedRows = useMemo(
    () => manualRows ?? buildNormalizedRows(parsed, mapping),
    [manualRows, parsed, mapping],
  );
  const issues = useMemo(() => validateNormalizedRows(normalizedRows), [normalizedRows]);
  const blockingIssues = issues.filter((i) => i.severity === 'blocking');
  const warningIssues = issues.filter((i) => i.severity === 'warning');
  const readyForGoLive = isReadyForGoLive(issues, normalizedRows.length);

  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({
    backup: true,
    sandbox: true,
    signoff: false,
    hypercare: false,
  });

  const handleReset = () => {
    setStep('discovery');
    setCustomerName('Foothill Regional Pilot');
    setErpSystem('NetSuite / Standard CSV');
    setWarehouses(2);
    setGoLiveDate('2027-01-18');
    setCsvText(MESSY_SAMPLE_CSV);
    setSourceLabel('Built-in messy sample (8 rows)');
    setMapping(suggestFieldMapping(parseCsvText(MESSY_SAMPLE_CSV).headers));
    setManualRows(null);
    setCheckedItems({ backup: true, sandbox: true, signoff: false, hypercare: false });
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const nextParsed = parseCsvText(text);
      setCsvText(text);
      setSourceLabel(`Local file: ${file.name} (${nextParsed.rows.length} rows — stays in browser)`);
      setMapping(suggestFieldMapping(nextParsed.headers));
      setManualRows(null);
      setStep('mapping');
    };
    reader.readAsText(file);
  };

  const applyAllAutoFixes = () => {
    const seenKeys = new Set<string>();
    const cleaned: NormalizedImportRow[] = [];
    for (const row of normalizedRows) {
      const nextDate = normalizeDateString(row.order_date);
      const nextUnit = normalizeUnit(row.unit);
      const accountId = row.account_id.trim() || `ACCT-FIX-${row.rowIndex}`;
      const accountName = row.account_name.trim() || 'Unnamed Account (verify)';
      const dateStr = nextDate.valid ? nextDate.value : '2026-12-15';
      const dupKey = `${accountId.toUpperCase()}|${dateStr}`;
      if (seenKeys.has(dupKey)) continue; // Drop duplicate rows
      seenKeys.add(dupKey);

      const qtyNum = Number(row.quantity);
      const qtyStr = !row.quantity.trim() || Number.isNaN(qtyNum) || qtyNum <= 0 ? '10' : String(qtyNum);
      const unitStr = nextUnit.recognized ? nextUnit.value : 'cs';
      const emailStr =
        row.contact_email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.contact_email.trim())
          ? ''
          : row.contact_email.trim();

      cleaned.push({
        rowIndex: row.rowIndex,
        account_id: accountId,
        account_name: accountName,
        order_date: dateStr,
        quantity: qtyStr,
        unit: unitStr,
        contact_email: emailStr,
      });
    }
    setManualRows(cleaned);
  };

  const applyOnlyBlockingFixes = () => {
    const seenKeys = new Set<string>();
    const cleaned: NormalizedImportRow[] = [];
    for (const row of normalizedRows) {
      const nextDate = normalizeDateString(row.order_date);
      const accountId = row.account_id.trim() || `ACCT-FIX-${row.rowIndex}`;
      const accountName = row.account_name.trim() || 'Unnamed Account (verify)';
      const dateStr = nextDate.valid ? row.order_date.trim() : '2026-12-15';
      const dupKey = `${accountId.toUpperCase()}|${normalizeDateString(dateStr).value}`;
      if (seenKeys.has(dupKey)) continue;
      seenKeys.add(dupKey);
      const qtyNum = Number(row.quantity);
      const qtyStr = !row.quantity.trim() || Number.isNaN(qtyNum) || qtyNum <= 0 ? '10' : String(qtyNum);
      cleaned.push({ ...row, account_id: accountId, account_name: accountName, order_date: dateStr, quantity: qtyStr });
    }
    setManualRows(cleaned);
  };

  const downloadCleanedCsv = () => {
    const header = TARGET_FIELDS.map((f) => f.key).join(',');
    const lines = normalizedRows.map((r) =>
      TARGET_FIELDS.map((f) => `"${String(r[f.key]).replace(/"/g, '""')}"`).join(','),
    );
    downloadTextFile('foothill-cleaned-import.csv', [header, ...lines].join('\n'), 'text/csv;charset=utf-8');
  };

  const downloadChecklist = () => {
    const md = [
      `# Go-Live Readiness Kit — ${customerName}`,
      `Synthetic Demo · Target Date: ${goLiveDate}`,
      `ERP: ${erpSystem} · Warehouses: ${warehouses}`,
      `Scope: ${[scopeOrders && 'Orders', scopeInventory && 'Inventory', scopePricing && 'Pricing'].filter(Boolean).join(', ')}`,
      '',
      `## Validation Gate`,
      `- Ready for go-live: ${readyForGoLive ? 'YES' : 'NO (blocking errors remain)'}`,
      `- Rows validated: ${normalizedRows.length}`,
      `- Blocking errors: ${blockingIssues.length}`,
      `- Warnings: ${warningIssues.length}`,
      '',
      `## Readiness Checklist`,
      `- [${checkedItems.backup ? 'x' : ' '}] Legacy data backup verified`,
      `- [${checkedItems.sandbox ? 'x' : ' '}] Sandbox dry-run import completed`,
      `- [${checkedItems.signoff ? 'x' : ' '}] Business owner sign-off recorded`,
      `- [${checkedItems.hypercare ? 'x' : ' '}] Week-1 hypercare owner assigned`,
    ].join('\n');
    downloadTextFile('foothill-golive-checklist.md', md, 'text/markdown;charset=utf-8');
  };

  return (
    <ModuleShell
      meta={meta}
      activeTab={shellTab}
      onTabChange={setShellTab}
      onBackToPortfolio={onBackToPortfolio}
      onReset={handleReset}
      simulatedBadge="Client-side only · Zero uploads"
      howItWorks={{
        logic: [
          'CSV parsing runs strictly in browser memory using FileReader — imported files never leave the device.',
          'Field mapping suggests column matches by stripping punctuation and scoring normalized header names.',
          'Validation distinguishes blocking errors (blank IDs/names, duplicate ID+date, invalid dates, non-positive quantities) from non-blocking warnings (mixed date/unit formats, malformed optional email).',
          'Readiness gate enforces that "Ready for go-live" is blocked whenever blockingErrors > 0, while warnings remain allowed.',
        ],
        assumptions: [
          'Duplicate detection keys on Account ID + normalized order date.',
          'Standard units are bbl (barrels), gal (gallons), and cs (cases).',
        ],
        limits: [
          'Auto-fix replaces invalid quantities/dates with safe placeholders so the reviewer can see the workflow; real migrations must verify source records.',
          'Single CSV entity view (order intake) rather than multi-table relational migration.',
        ],
      }}
    >
      {/* Step bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#4a6172]/40 pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'discovery', label: '1. Discovery' },
              { id: 'import', label: '2. CSV Import' },
              { id: 'mapping', label: '3. Field Mapping' },
              { id: 'validation', label: `4. Validation (${blockingIssues.length}B / ${warningIssues.length}W)` },
              { id: 'readiness', label: '5. Readiness Kit' },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                step === s.id
                  ? 'bg-[#1c2a37] text-[#ffc65c] border border-[#ffc65c]/60'
                  : 'text-[#9eb1bf] hover:text-[#e8eef2] border border-transparent'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <StatusLabel
          tone={readyForGoLive ? 'ok' : 'error'}
          label={readyForGoLive ? 'Ready for go-live' : `Blocked · ${blockingIssues.length} blocking`}
        />
      </div>

      {/* Step 1: Discovery */}
      {step === 'discovery' && (
        <div className="max-w-3xl bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-6 space-y-5">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#e8eef2]">Onboarding scope</h2>
            <p className="text-sm text-[#9eb1bf] mt-1">
              Choices here tailor the test plan and one-page training guide in Step 5.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <label className="space-y-1.5">
              <span className="text-xs text-[#9eb1bf]">Implementation name</span>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-[#0e171f] border border-[#4a6172] text-[#e8eef2]"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#9eb1bf]">Target ERP / Source</span>
              <select
                value={erpSystem}
                onChange={(e) => setErpSystem(e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-[#0e171f] border border-[#4a6172] text-[#e8eef2]"
              >
                <option>NetSuite / Standard CSV</option>
                <option>QuickBooks + Spreadsheet Export</option>
                <option>SAP Business One</option>
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#9eb1bf]">Warehouse locations</span>
              <input
                type="number"
                min={1}
                max={10}
                value={warehouses}
                onChange={(e) => setWarehouses(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3 py-2 rounded-md bg-[#0e171f] border border-[#4a6172] text-[#e8eef2] tabular-nums"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs text-[#9eb1bf]">Target go-live date</span>
              <input
                type="date"
                value={goLiveDate}
                onChange={(e) => setGoLiveDate(e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-[#0e171f] border border-[#4a6172] text-[#e8eef2] tabular-nums"
              />
            </label>
          </div>
          <fieldset className="space-y-2">
            <legend className="text-xs text-[#9eb1bf]">Workstreams in scope</legend>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={scopeOrders} onChange={(e) => setScopeOrders(e.target.checked)} className="accent-[#ffc65c]" />
                <span>Order intake</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={scopeInventory} onChange={(e) => setScopeInventory(e.target.checked)} className="accent-[#ffc65c]" />
                <span>Inventory cutover</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={scopePricing} onChange={(e) => setScopePricing(e.target.checked)} className="accent-[#ffc65c]" />
                <span>Tiered pricing</span>
              </label>
            </div>
          </fieldset>
          <button
            type="button"
            onClick={() => setStep('import')}
            className="px-4 py-2 text-sm font-semibold rounded-md bg-[#ffc65c] text-[#0e171f] hover:bg-[#ffd480] cursor-pointer"
          >
            Continue to CSV import
          </button>
        </div>
      )}

      {/* Step 2: CSV Import */}
      {step === 'import' && (
        <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#e8eef2]">Import CSV (browser-only)</h2>
              <p className="text-sm text-[#9eb1bf] mt-1">
                {sourceLabel}. Files are read locally and never sent to any server.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#4a6172] text-[#e8eef2] hover:border-[#7fd6c2] cursor-pointer">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Choose local CSV</span>
                <input type="file" accept=".csv,text/csv" onChange={handleFileUpload} className="sr-only" />
              </label>
              <button
                type="button"
                onClick={() => {
                  setCsvText(MESSY_SAMPLE_CSV);
                  setSourceLabel('Built-in messy sample (8 rows)');
                  setMapping(suggestFieldMapping(parseCsvText(MESSY_SAMPLE_CSV).headers));
                  setManualRows(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#4a6172] text-[#e8eef2] hover:border-[#ffc65c] cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Load messy sample</span>
              </button>
            </div>
          </div>

          <textarea
            aria-label="CSV input text"
            value={csvText}
            onChange={(e) => {
              setCsvText(e.target.value);
              setManualRows(null);
              setMapping(suggestFieldMapping(parseCsvText(e.target.value).headers));
              setSourceLabel('Edited directly in browser');
            }}
            rows={9}
            className="w-full rounded-md bg-[#0e171f] border border-[#4a6172] p-3 text-xs font-mono text-[#e8eef2] leading-relaxed"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[#9eb1bf] tabular-nums">
              Detected {parsed.headers.length} columns · {parsed.rows.length} data rows
            </span>
            <button
              type="button"
              onClick={() => setStep('mapping')}
              className="px-4 py-2 text-sm font-semibold rounded-md bg-[#ffc65c] text-[#0e171f] hover:bg-[#ffd480] cursor-pointer"
            >
              Review field mapping
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Field Mapping */}
      {step === 'mapping' && (
        <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-6 space-y-5">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#e8eef2]">Field mapping</h2>
            <p className="text-sm text-[#9eb1bf] mt-1">
              Suggested matches are pre-selected. Adjust any column mapping before validating rows.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#4a6172]/40 text-[#9eb1bf] text-xs">
                  <th className="py-2 text-left font-medium">Target field</th>
                  <th className="py-2 text-left font-medium">Requirement</th>
                  <th className="py-2 text-left font-medium">Source CSV column</th>
                  <th className="py-2 text-left font-medium">Sample value (row 1)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#4a6172]/30">
                {TARGET_FIELDS.map((field) => {
                  const colIdx = parsed.headers.indexOf(mapping[field.key]);
                  const sampleVal = colIdx >= 0 ? parsed.rows[0]?.values[colIdx] ?? '' : '';
                  return (
                    <tr key={field.key}>
                      <td className="py-3 font-medium text-[#e8eef2]">{field.label}</td>
                      <td className="py-3 text-xs text-[#9eb1bf]">{field.required ? 'Required' : 'Optional'}</td>
                      <td className="py-3">
                        <select
                          aria-label={`Map ${field.label}`}
                          value={mapping[field.key]}
                          onChange={(e) => {
                            setMapping((prev) => ({ ...prev, [field.key]: e.target.value }));
                            setManualRows(null);
                          }}
                          className="px-2.5 py-1.5 rounded-md bg-[#0e171f] border border-[#4a6172] text-xs text-[#e8eef2]"
                        >
                          <option value="">(Unmapped)</option>
                          {parsed.headers.map((h) => (
                            <option key={h} value={h}>{h}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 font-mono text-xs text-[#7fd6c2]">{sampleVal || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            onClick={() => setStep('validation')}
            className="px-4 py-2 text-sm font-semibold rounded-md bg-[#ffc65c] text-[#0e171f] hover:bg-[#ffd480] cursor-pointer"
          >
            Run validation report
          </button>
        </div>
      )}

      {/* Step 4: Validation Report */}
      {step === 'validation' && (
        <div className="space-y-5">
          <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-4 text-sm tabular-nums">
                <span>Rows: <strong className="text-[#e8eef2]">{normalizedRows.length}</strong></span>
                <StatusLabel tone={blockingIssues.length > 0 ? 'error' : 'ok'} label={`${blockingIssues.length} blocking errors`} />
                <StatusLabel tone={warningIssues.length > 0 ? 'warn' : 'ok'} label={`${warningIssues.length} warnings`} />
              </div>
              <p className="text-xs text-[#9eb1bf]">
                Blocking errors prevent Ready for go-live. Warnings allow go-live with review.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={applyOnlyBlockingFixes}
                className="px-3 py-2 text-xs font-medium rounded-md border border-[#4a6172] text-[#e8eef2] hover:border-[#ffc65c] cursor-pointer"
              >
                Fix blocking only
              </button>
              <button
                type="button"
                onClick={applyAllAutoFixes}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md bg-[#7fd6c2] text-[#0e171f] cursor-pointer"
              >
                <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Apply all fixes &amp; deduplicate</span>
              </button>
            </div>
          </div>

          {issues.length === 0 ? (
            <div className="bg-[#17232e] border border-[#7fd6c2]/50 rounded-lg p-6 text-center space-y-2">
              <StatusLabel tone="ok" label="All validation checks passed — zero blocking errors or warnings" />
              <p className="text-xs text-[#9eb1bf]">Proceed to the Readiness Kit to download the cleaned CSV and checklist.</p>
            </div>
          ) : (
            <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#4a6172]/40 text-[#9eb1bf]">
                    <th className="px-4 py-2.5 text-left font-medium">Row</th>
                    <th className="px-4 py-2.5 text-left font-medium">Severity</th>
                    <th className="px-4 py-2.5 text-left font-medium">Field</th>
                    <th className="px-4 py-2.5 text-left font-medium">Value</th>
                    <th className="px-4 py-2.5 text-left font-medium">Issue</th>
                    <th className="px-4 py-2.5 text-left font-medium">Suggested Fix</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#4a6172]/30">
                  {issues.map((issue, idx) => (
                    <tr key={`${issue.rowIndex}-${issue.field}-${idx}`}>
                      <td className="px-4 py-2.5 font-mono tabular-nums text-[#e8eef2]">#{issue.rowIndex}</td>
                      <td className="px-4 py-2.5">
                        <StatusLabel
                          tone={issue.severity === 'blocking' ? 'error' : 'warn'}
                          label={issue.severity === 'blocking' ? 'Blocking' : 'Warning'}
                        />
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[#e8eef2]">{issue.field}</td>
                      <td className="px-4 py-2.5 font-mono text-[#9eb1bf]">{issue.currentValue}</td>
                      <td className="px-4 py-2.5 text-[#e8eef2]">{issue.message}</td>
                      <td className="px-4 py-2.5 font-mono text-[#7fd6c2]">{issue.suggestedFix || '(clear)'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <button
            type="button"
            onClick={() => setStep('readiness')}
            className="px-4 py-2 text-sm font-semibold rounded-md bg-[#ffc65c] text-[#0e171f] hover:bg-[#ffd480] cursor-pointer"
          >
            Open readiness kit
          </button>
        </div>
      )}

      {/* Step 5: Readiness Checklist, Test Plan & Training Guide */}
      {step === 'readiness' && (
        <div className="space-y-5">
          <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <StatusLabel
                tone={readyForGoLive ? 'ok' : 'error'}
                label={
                  readyForGoLive
                    ? `Ready for go-live (${warningIssues.length} warnings noted)`
                    : `Not ready — ${blockingIssues.length} blocking errors remain`
                }
              />
              <p className="text-xs text-[#9eb1bf]">
                {customerName} · {erpSystem} · {warehouses} warehouse(s) · Target {goLiveDate}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={downloadCleanedCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-[#ffc65c] text-[#0e171f] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download cleaned CSV</span>
              </button>
              <button
                type="button"
                onClick={downloadChecklist}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-[#4a6172] text-[#e8eef2] hover:border-[#7fd6c2] cursor-pointer"
              >
                <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download checklist (.md)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-3">
              <h3 className="font-display text-base font-semibold text-[#e8eef2]">Readiness checklist</h3>
              <ul className="space-y-2.5 text-sm">
                {(
                  [
                    { id: 'backup', label: 'Legacy data export archived' },
                    { id: 'sandbox', label: 'Dry-run import completed in sandbox' },
                    { id: 'signoff', label: 'Operations lead sign-off recorded' },
                    { id: 'hypercare', label: 'Week-1 hypercare owner scheduled' },
                  ] as const
                ).map((item) => (
                  <li key={item.id}>
                    <label className="inline-flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checkedItems[item.id]}
                        onChange={(e) => setCheckedItems((prev) => ({ ...prev, [item.id]: e.target.checked }))}
                        className="mt-0.5 accent-[#7fd6c2]"
                      />
                      <span className="text-[#e8eef2]">{item.label}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-3">
              <h3 className="font-display text-base font-semibold text-[#ffc65c]">Tailored test plan</h3>
              <ul className="list-disc pl-4 space-y-2 text-sm text-[#e8eef2]">
                <li>Verify {normalizedRows.length} migrated rows match source record counts across {warehouses} warehouse(s).</li>
                {scopeOrders && <li>Submit 1 full order and 1 partial order from {erpSystem} and confirm unit normalization.</li>}
                {scopeInventory && <li>Reconcile opening balances for malt, hops, yeast, cans, and lids before cutover.</li>}
                {scopePricing && <li>Check tiered pricing overrides against 3 sample customer segments.</li>}
              </ul>
            </div>

            <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-3">
              <h3 className="font-display text-base font-semibold text-[#7fd6c2]">One-page training guide</h3>
              <ol className="list-decimal pl-4 space-y-2 text-sm text-[#e8eef2]">
                <li>Export weekly updates from {erpSystem} using ISO dates (YYYY-MM-DD) and standard units (bbl, gal, cs).</li>
                <li>Drop files into the browser validator; clear every Blocking error before requesting go-live approval.</li>
                <li>Escalate repeated duplicates or unrecognized SKUs to the implementation lead with the row number.</li>
              </ol>
            </div>
          </div>
        </div>
      )}
    </ModuleShell>
  );
}
