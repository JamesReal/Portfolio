import { useMemo, useState, type ChangeEvent } from 'react';
import { CheckSquare, Download, FileSpreadsheet, Upload, Wand2 } from 'lucide-react';
import { ModuleShell, type ShellTab } from '../../components/ModuleShell.tsx';
import { StatusLabel } from '../../components/StatusLabel.tsx';
import { PORTFOLIO_MODULES } from '../../data/modules.ts';
import {
  TARGET_FIELDS,
  buildNormalizedRows,
  buildReconciledImport,
  evaluateLaunchReadiness,
  parseCsvText,
  suggestFieldMapping,
  validateNormalizedRows,
  type ReconciledImportResult,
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
  const [shellTab, setShellTab] = useState<ShellTab>('demo');
  const [step, setStep] = useState<GoLiveStep>('validation');

  // Discovery scope
  const [customerName, setCustomerName] = useState('Foothill Regional Pilot');
  const [erpSystem, setErpSystem] = useState('Standard CSV Migration');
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
  const [reconciled, setReconciled] = useState<ReconciledImportResult | null>(null);
  const [inferredReviewed, setInferredReviewed] = useState(false);

  // Immutable original rows derived directly from source CSV + current field mapping (R2-01)
  const baseRows = useMemo(
    () => buildNormalizedRows(parsed, mapping),
    [parsed, mapping],
  );
  const normalizedRows = reconciled ? reconciled.cleanedRows : baseRows;
  const issues = useMemo(() => validateNormalizedRows(normalizedRows), [normalizedRows]);
  const blockingIssues = issues.filter((i) => i.severity === 'blocking');
  const warningIssues = issues.filter((i) => i.severity === 'warning');

  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({
    backup: true,
    sandbox: true,
    signoff: false,
    hypercare: false,
  });

  // R2-02: Any unreviewed proposed/placeholder business values keep BOTH gates closed
  const unresolvedProposedCount = reconciled && !inferredReviewed ? reconciled.proposedCount : 0;

  const requiredTaskStates = [
    checkedItems.backup,
    checkedItems.sandbox,
    checkedItems.signoff,
    checkedItems.hypercare,
  ];
  const readiness = evaluateLaunchReadiness(
    issues,
    normalizedRows.length,
    requiredTaskStates,
    unresolvedProposedCount,
  );

  const resetSignoffForDataChange = () => {
    setReconciled(null);
    setInferredReviewed(false);
    setCheckedItems((prev) => ({ ...prev, signoff: false, hypercare: false }));
  };

  const handleReset = () => {
    setStep('validation');
    setCustomerName('Foothill Regional Pilot');
    setErpSystem('Standard CSV Migration');
    setWarehouses(2);
    setGoLiveDate('2027-01-18');
    setCsvText(MESSY_SAMPLE_CSV);
    setSourceLabel('Built-in messy sample (8 rows)');
    setMapping(suggestFieldMapping(parseCsvText(MESSY_SAMPLE_CSV).headers));
    setReconciled(null);
    setInferredReviewed(false);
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
      resetSignoffForDataChange();
      setStep('mapping');
    };
    reader.readAsText(file);
  };

  const runFixPass = (fixWarnings: boolean) => {
    // R2-01: Always derive from immutable baseRows so repeated runs and switching modes stay exact
    const result = buildReconciledImport(baseRows, { fixWarnings });
    setReconciled(result);
    setInferredReviewed(false);
    setCheckedItems((prev) => ({ ...prev, signoff: false, hypercare: false }));
  };

  const downloadCleanedCsv = () => {
    if (!readiness.dataReady) return;
    const header = TARGET_FIELDS.map((f) => f.key).join(',');
    const lines = normalizedRows.map((r) =>
      TARGET_FIELDS.map((f) => `"${String(r[f.key]).replace(/"/g, '""')}"`).join(','),
    );
    downloadTextFile('foothill-cleaned-import.csv', [header, ...lines].join('\n'), 'text/csv;charset=utf-8');
  };

  const downloadIssuesCsv = () => {
    const header = 'row_index,severity,field,current_value,issue,suggested_fix';
    const lines = issues.map((i) =>
      [i.rowIndex, i.severity, i.field, i.currentValue, i.message, i.suggestedFix]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(','),
    );
    downloadTextFile('foothill-validation-issues.csv', [header, ...lines].join('\n'), 'text/csv;charset=utf-8');
  };

  const downloadChecklist = () => {
    const md = [
      `# Go-Live Readiness Kit — ${customerName}`,
      `Synthetic Demo · Target Date: ${goLiveDate}`,
      `Source: ${erpSystem} · Warehouses: ${warehouses}`,
      `Scope: ${[scopeOrders && 'Orders', scopeInventory && 'Inventory', scopePricing && 'Pricing'].filter(Boolean).join(', ')}`,
      '',
      `## Separate Readiness Gates`,
      `- Data validated: ${readiness.dataReady ? 'YES' : `NO (${readiness.blockingCount} blocking errors, ${readiness.unresolvedProposedCount} unreviewed proposed rows)`}`,
      `- Launch approved: ${readiness.launchReady ? 'YES' : `NO (${readiness.remainingTasks} launch tasks remaining)`}`,
      `- Status: ${readiness.statusLabel}`,
      `- Rows: ${baseRows.length} original input → ${normalizedRows.length} current`,
      `- Warnings: ${readiness.warningCount}`,
      '',
      `## Readiness Checklist (backup/sandbox pre-checked as simulated)`,
      `- [${checkedItems.backup ? 'x' : ' '}] Legacy data export archived`,
      `- [${checkedItems.sandbox ? 'x' : ' '}] Dry-run import completed in sandbox`,
      `- [${checkedItems.signoff ? 'x' : ' '}] Operations lead sign-off recorded`,
      `- [${checkedItems.hypercare ? 'x' : ' '}] Week-1 hypercare owner assigned`,
    ].join('\n');
    downloadTextFile('foothill-golive-checklist.md', md, 'text/markdown;charset=utf-8');
  };

  const reconciliation = reconciled?.log ?? [];
  const mergedCount = reconciled?.mergedCount ?? 0;
  const modifiedCount = reconciled?.modifiedCount ?? 0;
  const proposedCount = reconciled?.proposedCount ?? 0;

  return (
    <ModuleShell
      meta={meta}
      activeTab={shellTab}
      onTabChange={setShellTab}
      onBackToPortfolio={onBackToPortfolio}
      onReset={handleReset}
      experienceNote="I’ve helped test new systems and train the people using them. In this example, check which records need a decision before the customer can go live."
      simulatedBadge="Client-side only · Zero uploads"
      howItWorks={{
        logic: [
          'CSV parsing runs strictly in browser memory using FileReader — imported files never leave your device.',
          'Every cleanup pass derives output rows and the cumulative reconciliation log from the immutable original source rows, linking merged duplicates to their survivor row.',
          'Proposed placeholder values (blank IDs, defaulted quantities, unknown units) keep both clean export and launch approval locked until explicitly reviewed.',
        ],
        assumptions: [
          'Duplicate detection keys on Account ID + normalized order date.',
          'Backup and sandbox items start checked as simulated sample progress; sign-off and hypercare reset whenever source rows or mappings change.',
        ],
        limits: [
          'Proposed dates, placeholder IDs, and defaulted positive quantities are strictly for demo review and are not verified customer order data.',
          'All sample records and migration steps are fictional (synthetic seed 20261229).',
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
          tone={readiness.launchReady ? 'ok' : readiness.dataReady ? 'warn' : 'error'}
          label={readiness.statusLabel}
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
              <span className="text-xs text-[#9eb1bf]">Source format</span>
              <select
                value={erpSystem}
                onChange={(e) => setErpSystem(e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-[#0e171f] border border-[#4a6172] text-[#e8eef2]"
              >
                <option>Standard CSV Migration</option>
                <option>Spreadsheet Export (legacy)</option>
                <option>Flat-file ERP Extract</option>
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
              <h2 className="font-display text-xl font-semibold text-[#e8eef2]">Import CSV (browser-only privacy)</h2>
              <p className="text-sm text-[#9eb1bf] mt-1">
                {sourceLabel}. Files are parsed in browser memory and never uploaded anywhere.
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
                  resetSignoffForDataChange();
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
              resetSignoffForDataChange();
              setMapping(suggestFieldMapping(parseCsvText(e.target.value).headers));
              setSourceLabel('Edited directly in browser');
            }}
            rows={9}
            className="w-full rounded-md bg-[#0e171f] border border-[#4a6172] p-3 text-xs font-mono text-[#e8eef2] leading-relaxed"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[#9eb1bf] tabular-nums">
              Detected {parsed.headers.length} columns · {parsed.rows.length} input rows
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
                            resetSignoffForDataChange();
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
                <span>Input: <strong className="text-[#e8eef2]">{parsed.rows.length}</strong> → Current: <strong className="text-[#e8eef2]">{normalizedRows.length}</strong></span>
                <StatusLabel tone={blockingIssues.length > 0 ? 'error' : 'ok'} label={`${blockingIssues.length} blocking`} />
                <StatusLabel tone={warningIssues.length > 0 ? 'warn' : 'ok'} label={`${warningIssues.length} warnings`} />
              </div>
              <p className="text-xs text-[#9eb1bf]">
                Blocking errors disable clean CSV export and block launch. Warnings remain visible for review.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => runFixPass(false)}
                className="px-3 py-2 text-xs font-medium rounded-md border border-[#4a6172] text-[#e8eef2] hover:border-[#ffc65c] cursor-pointer"
              >
                Fix blocking only
              </button>
              <button
                type="button"
                onClick={() => runFixPass(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md bg-[#7fd6c2] text-[#0e171f] cursor-pointer"
              >
                <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Apply all fixes &amp; deduplicate</span>
              </button>
            </div>
          </div>

          {issues.length === 0 && unresolvedProposedCount === 0 ? (
            <div className="bg-[#17232e] border border-[#7fd6c2]/50 rounded-lg p-5 space-y-2">
              <StatusLabel tone="ok" label="Data validated — zero blocking errors or unreviewed proposals" />
              <p className="text-xs text-[#9eb1bf]">
                Next step: open Readiness Kit to complete remaining launch approvals and download the reconciled CSV.
              </p>
            </div>
          ) : issues.length === 0 && unresolvedProposedCount > 0 ? (
            <div className="bg-[#17232e] border border-[#ffc65c]/60 rounded-lg p-5 space-y-2">
              <StatusLabel tone="warn" label={`${unresolvedProposedCount} rows contain proposed placeholder values — review required`} />
              <p className="text-xs text-[#9eb1bf]">
                No syntax errors remain, but defaulted IDs, quantities, dates, or units are proposed values (not confirmed customer data). Review the table below before clean export and launch approval unlock.
              </p>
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

          {/* Row reconciliation table (always derived from immutable source rows) */}
          {reconciliation.length > 0 && (
            <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-[#4a6172]/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[#e8eef2]">
                  Source-to-output log: {baseRows.length} original rows → {normalizedRows.length} output rows ({mergedCount} merged duplicate, {modifiedCount} modified, {proposedCount} with proposed values)
                </span>
                {proposedCount > 0 && (
                  <label className="inline-flex items-center gap-2 text-[#ffc65c] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={inferredReviewed}
                      onChange={(e) => {
                        setInferredReviewed(e.target.checked);
                        if (!e.target.checked) {
                          setCheckedItems((prev) => ({ ...prev, signoff: false, hypercare: false }));
                        }
                      }}
                      className="accent-[#ffc65c]"
                    />
                    <span>I reviewed proposed placeholder values</span>
                  </label>
                )}
              </div>
              <div className="overflow-x-auto max-h-[260px] overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="border-b border-[#4a6172]/30 text-[#9eb1bf]">
                    <tr>
                      <th className="px-4 py-2 text-left font-medium">Orig. Row</th>
                      <th className="px-4 py-2 text-left font-medium">Orig. ID</th>
                      <th className="px-4 py-2 text-left font-medium">Action</th>
                      <th className="px-4 py-2 text-left font-medium">Reason / Change</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#4a6172]/25">
                    {reconciliation.map((rec) => (
                      <tr key={rec.originalRow}>
                        <td className="px-4 py-2 font-mono tabular-nums text-[#e8eef2]">#{rec.originalRow}</td>
                        <td className="px-4 py-2 font-mono text-[#9eb1bf]">{rec.originalId}</td>
                        <td className="px-4 py-2">
                          <StatusLabel
                            tone={rec.action === 'merged_duplicate' ? 'warn' : rec.action === 'proposed_review' ? 'warn' : rec.action === 'modified' ? 'info' : 'ok'}
                            label={
                              rec.action === 'merged_duplicate'
                                ? `Merged → #${rec.survivorRow}`
                                : rec.action === 'proposed_review'
                                  ? 'Proposed (review)'
                                  : rec.action === 'modified'
                                    ? 'Normalized'
                                    : 'Kept'
                            }
                          />
                        </td>
                        <td className="px-4 py-2 text-[#e8eef2]">{rec.detail}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
              <div className="flex flex-wrap items-center gap-4">
                <StatusLabel
                  tone={readiness.dataReady ? 'ok' : blockingIssues.length > 0 ? 'error' : 'warn'}
                  label={
                    readiness.dataReady
                      ? `Data validated (${warningIssues.length} ${warningIssues.length === 1 ? 'warning' : 'warnings'})`
                      : blockingIssues.length > 0
                        ? `Data blocked (${blockingIssues.length} blocking)`
                        : `Review required (${readiness.unresolvedProposedCount} proposed ${readiness.unresolvedProposedCount === 1 ? 'row' : 'rows'})`
                  }
                />
                <StatusLabel
                  tone={readiness.launchReady ? 'ok' : 'warn'}
                  label={
                    readiness.launchReady
                      ? 'Launch approved'
                      : readiness.remainingTasks > 0
                        ? `Launch pending (${readiness.remainingTasks} ${readiness.remainingTasks === 1 ? 'task' : 'tasks'} left)`
                        : 'Checklist complete · data review pending'
                  }
                />
              </div>
              {!readiness.launchReady && readiness.remainingTasks === 0 && (readiness.unresolvedProposedCount > 0 || blockingIssues.length > 0) && (
                <p className="text-xs text-[#ffc65c] leading-relaxed">
                  {blockingIssues.length > 0
                    ? `Checklist complete. Resolve ${blockingIssues.length} blocking ${blockingIssues.length === 1 ? 'error' : 'errors'} before launch. `
                    : `Checklist complete. Review ${readiness.unresolvedProposedCount} proposed ${readiness.unresolvedProposedCount === 1 ? 'row' : 'rows'} before launch. `}
                  <button
                    type="button"
                    onClick={() => setStep('validation')}
                    className="underline font-medium hover:text-[#ffd480] cursor-pointer"
                  >
                    Go to Validation
                  </button>
                </p>
              )}
              <p className="text-xs text-[#9eb1bf]">
                {customerName} · {baseRows.length} original input → {normalizedRows.length} current rows · Target {goLiveDate}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!readiness.dataReady && (
                <button
                  type="button"
                  onClick={downloadIssuesCsv}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-[#f08080] text-[#0e171f] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download issues CSV</span>
                </button>
              )}
              <button
                type="button"
                disabled={!readiness.dataReady}
                onClick={downloadCleanedCsv}
                title={
                  !readiness.dataReady
                    ? blockingIssues.length > 0
                      ? 'Resolve all blocking errors before exporting clean CSV'
                      : 'Review proposed placeholder values in Validation before exporting clean CSV'
                    : 'Download validated CSV'
                }
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md ${
                  readiness.dataReady
                    ? 'bg-[#ffc65c] text-[#0e171f] cursor-pointer'
                    : 'bg-[#0e171f] text-[#9eb1bf] border border-[#4a6172]/50 cursor-not-allowed'
                }`}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {readiness.dataReady
                    ? 'Download cleaned CSV'
                    : blockingIssues.length > 0
                      ? 'Clean CSV locked (blockers)'
                      : 'Clean CSV locked (review proposed)'}
                </span>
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
              <div>
                <h3 className="font-display text-base font-semibold text-[#e8eef2]">Launch approval checklist</h3>
                <p className="text-[11px] text-[#9eb1bf] mt-0.5">First two items pre-checked as simulated sample progress.</p>
              </div>
              <ul className="space-y-2.5 text-sm">
                {(
                  [
                    { id: 'backup', label: 'Legacy data export archived (simulated)' },
                    { id: 'sandbox', label: 'Dry-run import completed in sandbox (simulated)' },
                    { id: 'signoff', label: 'Operations lead sign-off recorded' },
                    { id: 'hypercare', label: 'Week-1 hypercare owner assigned' },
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
                <li>Verify {normalizedRows.length} migrated rows reconcile against {parsed.rows.length} source rows across {warehouses} warehouse(s).</li>
                {scopeOrders && <li>Submit 1 full order and 1 partial order and confirm unit normalization (bbl, gal, cs).</li>}
                {scopeInventory && <li>Reconcile opening balances for malt, hops, yeast, cans, and lids before cutover.</li>}
                {scopePricing && <li>Check tiered pricing overrides against 3 sample customer segments.</li>}
              </ul>
            </div>

            <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-3">
              <h3 className="font-display text-base font-semibold text-[#7fd6c2]">One-page training guide</h3>
              <ol className="list-decimal pl-4 space-y-2 text-sm text-[#e8eef2]">
                <li>Export weekly updates using ISO dates (YYYY-MM-DD) and standard units (bbl, gal, cs).</li>
                <li>Drop files into the browser validator; clear every Blocking error before unlocking export.</li>
                <li>Record operations sign-off and hypercare owner before switching launch approval to Ready.</li>
              </ol>
            </div>
          </div>
        </div>
      )}
    </ModuleShell>
  );
}
