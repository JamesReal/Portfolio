import { useMemo, useState } from 'react';
import { Printer, CheckCircle2, XCircle, Wrench, FileText, Activity, GitCompare, Gauge } from 'lucide-react';
import { ModuleShell, type ShellTab } from '../../components/ModuleShell.tsx';
import { StatusLabel } from '../../components/StatusLabel.tsx';
import { PORTFOLIO_MODULES } from '../../data/modules.ts';
import { simulateCaseFileTrend } from '../../lib/core.ts';

type CaseSubTab = 'ticket' | 'evidence' | 'hypotheses' | 'resolution';
type HypothesisDecision = 'unreviewed' | 'in' | 'out';

interface HypothesisItem {
  id: string;
  title: string;
  correctOutcome: 'in' | 'out';
  whyFailsOrHolds: string;
}

const HYPOTHESES: HypothesisItem[] = [
  {
    id: 'h1',
    title: 'Glycol chiller capacity degraded or tripped',
    correctOutcome: 'out',
    whyFailsOrHolds:
      'Ruled out: Adjacent fermenters FV-01 and FV-02 on the same header hold 34.0°F normally, and full-fill batches on FV-03 cool on schedule.',
  },
  {
    id: 'h2',
    title: 'Pneumatic supply air lines physically swapped at FV-03',
    correctOutcome: 'out',
    whyFailsOrHolds:
      'Ruled out: Field walkdown confirms tag FV03-GL-LOWER terminates on the bottom jacket actuator and FV03-GL-UPPER terminates on the top actuator. No recent piping work occurred.',
  },
  {
    id: 'h3',
    title: 'RTD temperature sensor reading drifted high',
    correctOutcome: 'out',
    whyFailsOrHolds:
      'Ruled out: Handheld calibrated probe in the FV-03 thermowell reads within 0.2°F of the PLC value (46.8°F vs 47.0°F).',
  },
  {
    id: 'h4',
    title: 'Software update reversed upper/lower cooling valve expression',
    correctOutcome: 'in',
    whyFailsOrHolds:
      'Confirmed root cause: Release v2.4.1 overwrote the FV-03 cooling split expression, routing lower-zone demand to the upper jacket. At ≤55% fill the upper jacket is above the liquid line, so cooling fails intermittently. HMI display tags were never updated, hiding the mismatch.',
  },
  {
    id: 'h5',
    title: 'Glycol strainer plugged on FV-03 return line',
    correctOutcome: 'out',
    whyFailsOrHolds:
      'Ruled out: Differential pressure across the return strainer is 2.1 psi (nominal < 5 psi), and flow reaches full rate whenever the tank is filled above 65%.',
  },
];

interface CaseFileModuleProps {
  onBackToPortfolio: () => void;
}

export function CaseFileModule({ onBackToPortfolio }: CaseFileModuleProps) {
  const meta = PORTFOLIO_MODULES.find((m) => m.id === 'case-file')!;
  const [shellTab, setShellTab] = useState<ShellTab>('overview');
  const [subTab, setSubTab] = useState<CaseSubTab>('ticket');
  const [fillPct, setFillPct] = useState<number>(50);
  const [fixApplied, setFixApplied] = useState<boolean>(false);
  const [decisions, setDecisions] = useState<Record<string, HypothesisDecision>>({
    h1: 'unreviewed',
    h2: 'unreviewed',
    h3: 'unreviewed',
    h4: 'unreviewed',
    h5: 'unreviewed',
  });

  const handleReset = () => {
    setSubTab('ticket');
    setFillPct(50);
    setFixApplied(false);
    setDecisions({
      h1: 'unreviewed',
      h2: 'unreviewed',
      h3: 'unreviewed',
      h4: 'unreviewed',
      h5: 'unreviewed',
    });
  };

  const trend = useMemo(() => simulateCaseFileTrend(fillPct, fixApplied), [fillPct, fixApplied]);
  const latestPoint = trend[trend.length - 1];
  const isFaultVisible = fillPct <= 55 && !fixApplied;

  const reviewedCount = Object.values(decisions).filter((v) => v !== 'unreviewed').length;
  const correctRuledIn = decisions.h4 === 'in';

  // SVG chart dimensions
  const chartW = 640;
  const chartH = 220;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const minT = 30;
  const maxT = 52;
  const xFor = (i: number) => padL + (i / (trend.length - 1)) * plotW;
  const yFor = (t: number) => padT + ((maxT - t) / (maxT - minT)) * plotH;
  const tempPath = trend
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(p.tempF).toFixed(1)}`)
    .join(' ');
  const spY = yFor(34);

  return (
    <ModuleShell
      meta={meta}
      activeTab={shellTab}
      onTabChange={setShellTab}
      onBackToPortfolio={onBackToPortfolio}
      onReset={handleReset}
      simulatedBadge="Simulated PLC / SCADA data"
      howItWorks={{
        logic: [
          'Temperature simulation computes cooling power from submerged cooling jackets only.',
          'When fill level is ≤ 55%, the upper jacket sits in headspace above the liquid line and contributes negligible cooling.',
          'With the pre-fix software expression, lower-zone demand is routed to the upper jacket tag while HMI graphics still display the old intended value.',
          'Applying the fix restores the mapping between lower/upper PLC outputs and HMI tags, immediately bringing FV-03 back toward the 34°F setpoint.',
        ],
        assumptions: [
          'Ambient heat gain is constant at +0.28°F per 30-minute step during the test window.',
          'Glycol supply header temperature is healthy and shared with FV-01 and FV-02.',
          'Valve actuators are linear 0–100% pneumatic valves verified by physical walkdown.',
        ],
        limits: [
          'Thermal dynamics are simplified to illustrate partial-fill fault masking rather than full CFD modeling.',
          'Change log diffs and PLC tags are simulated representations for structured root-cause training.',
        ],
      }}
    >
      {/* Sub-navigation bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#4a6172]/40 pb-3">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Case file steps">
          {(
            [
              { id: 'ticket', label: '1. Ticket', Icon: FileText },
              { id: 'evidence', label: '2. Evidence board', Icon: Activity },
              { id: 'hypotheses', label: `3. Hypotheses (${reviewedCount}/5)`, Icon: GitCompare },
              { id: 'resolution', label: '4. Resolution & KB', Icon: Wrench },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              role="tab"
              aria-selected={subTab === id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                subTab === id
                  ? 'bg-[#1c2a37] text-[#ffc65c] border border-[#ffc65c]/60'
                  : 'text-[#9eb1bf] hover:text-[#e8eef2] border border-transparent'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <StatusLabel
          tone={fixApplied ? 'ok' : isFaultVisible ? 'error' : 'warn'}
          label={
            fixApplied
              ? 'Fix applied · Cooling restored'
              : isFaultVisible
                ? `Fault active · ${fillPct}% fill`
                : `Fault masked · ${fillPct}% fill`
          }
        />
      </div>

      {/* Screen 1: Ticket */}
      {subTab === 'ticket' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-mono text-[#9eb1bf]">Ticket INC-2026-0418 · Tank FV-03 · Cellar A</p>
                <h2 className="font-display text-2xl font-semibold text-[#e8eef2] mt-1">
                  Intermittent cooling failure on half-filled fermenter
                </h2>
              </div>
              <StatusLabel tone={fixApplied ? 'ok' : 'warn'} label={fixApplied ? 'Resolved' : 'Investigating'} />
            </div>

            <div className="space-y-3 text-sm leading-relaxed text-[#e8eef2]">
              <div>
                <h3 className="font-display text-xs font-semibold text-[#ffc65c] mb-1">Symptom</h3>
                <p>
                  During 60 bbl half-batches on FV-03 (120 bbl vessel), beer stalls around 46–48°F during crash cool
                  even though the operator HMI reports the lower cooling jacket valve at 100% open. Full 120 bbl batches
                  cool normally.
                </p>
              </div>
              <div>
                <h3 className="font-display text-xs font-semibold text-[#ffc65c] mb-1">Impact</h3>
                <p>
                  Two Orchard Wheat half-batches missed packaging schedule by 18+ hours, increasing risk of yeast
                  autolysis and delaying downstream BT-01 transfer.
                </p>
              </div>
              <div>
                <h3 className="font-display text-xs font-semibold text-[#ffc65c] mb-1">Recent history</h3>
                <ul className="list-disc pl-5 space-y-1 text-[#9eb1bf]">
                  <li>2026-12-10: Routine glycol chiller PM passed; header holding 28°F.</li>
                  <li>2026-12-14: Cellar PLC software patch v2.4.1 deployed during scheduled downtime.</li>
                  <li>2026-12-18: Full 120 bbl batch of Canal IPA cooled cleanly on FV-03 (no complaint).</li>
                  <li>2026-12-22: Half-batch B-26-019 (60 bbl) failed to crash cool below 46.8°F.</li>
                </ul>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSubTab('evidence')}
              className="px-4 py-2 text-sm font-semibold rounded-md bg-[#ffc65c] text-[#0e171f] hover:bg-[#ffd480] transition-colors cursor-pointer"
            >
              Open evidence board
            </button>
          </div>

          <aside className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-6 space-y-4">
            <h3 className="font-display text-base font-semibold text-[#e8eef2]">Quick context</h3>
            <dl className="divide-y divide-[#4a6172]/30 text-sm">
              <div className="py-2.5 flex justify-between gap-2">
                <dt className="text-[#9eb1bf]">Asset</dt>
                <dd className="font-mono tabular-nums text-[#e8eef2]">FV-03 (120 bbl)</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <dt className="text-[#9eb1bf]">Zone</dt>
                <dd className="text-[#e8eef2]">Cellar A</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <dt className="text-[#9eb1bf]">Affected batches</dt>
                <dd className="font-mono tabular-nums text-[#e8eef2]">60 bbl (≤55% fill)</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <dt className="text-[#9eb1bf]">Target crash temp</dt>
                <dd className="font-mono tabular-nums text-[#7fd6c2]">34.0°F</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <dt className="text-[#9eb1bf]">Hypotheses reviewed</dt>
                <dd className="font-mono tabular-nums text-[#e8eef2]">{reviewedCount} / 5</dd>
              </div>
            </dl>
          </aside>
        </div>
      )}

      {/* Screen 2: Evidence Board */}
      {subTab === 'evidence' && (
        <div className="space-y-5">
          {/* Interactive fill-level & fix controls */}
          <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9eb1bf]">
                <Gauge className="h-4 w-4 text-[#ffc65c]" aria-hidden="true" />
                Test tank fill level:
              </span>
              <div className="flex items-center gap-1 bg-[#0e171f] p-1 rounded-md border border-[#4a6172]/50">
                <button
                  type="button"
                  onClick={() => setFillPct(50)}
                  className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer transition-colors ${
                    fillPct === 50 ? 'bg-[#ffc65c] text-[#0e171f]' : 'text-[#9eb1bf] hover:text-[#e8eef2]'
                  }`}
                >
                  50% fill (60 bbl)
                </button>
                <button
                  type="button"
                  onClick={() => setFillPct(95)}
                  className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer transition-colors ${
                    fillPct === 95 ? 'bg-[#7fd6c2] text-[#0e171f]' : 'text-[#9eb1bf] hover:text-[#e8eef2]'
                  }`}
                >
                  95% fill (114 bbl)
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFixApplied((prev) => !prev)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                fixApplied
                  ? 'bg-[#7fd6c2]/15 text-[#7fd6c2] border-[#7fd6c2]'
                  : 'bg-[#0e171f] text-[#ffc65c] border-[#ffc65c] hover:bg-[#ffc65c] hover:text-[#0e171f]'
              }`}
            >
              {fixApplied ? 'Revert PLC expression (re-test fault)' : 'Apply expression fix & preview trend'}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Temperature Trend Chart */}
            <div className="lg:col-span-2 bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#e8eef2]">
                    FV-03 Temperature Trend (Simulated)
                  </h2>
                  <p className="text-xs text-[#9eb1bf]">
                    Switch between 50% and 95% fill to observe how the fault is masked at full tank volume.
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-xs text-[#9eb1bf]">End temp</div>
                  <div className={`text-lg font-semibold ${latestPoint.tempF > 38 ? 'text-[#f08080]' : 'text-[#7fd6c2]'}`}>
                    {latestPoint.tempF.toFixed(1)}°F
                  </div>
                </div>
              </div>

              <div className="w-full overflow-x-auto">
                <svg
                  viewBox={`0 0 ${chartW} ${chartH}`}
                  className="w-full h-auto min-w-[460px]"
                  role="img"
                  aria-label={`Temperature trend at ${fillPct}% fill ending at ${latestPoint.tempF} degrees Fahrenheit`}
                >
                  {[30, 35, 40, 45, 50].map((tick) => (
                    <g key={tick}>
                      <line
                        x1={padL}
                        x2={chartW - padR}
                        y1={yFor(tick)}
                        y2={yFor(tick)}
                        stroke="#4a6172"
                        strokeOpacity="0.28"
                        strokeDasharray="3 3"
                      />
                      <text x={padL - 8} y={yFor(tick) + 4} textAnchor="end" fontSize="11" fill="#9eb1bf" fontFamily="JetBrains Mono, monospace">
                        {tick}°
                      </text>
                    </g>
                  ))}

                  {/* Setpoint line */}
                  <line
                    x1={padL}
                    x2={chartW - padR}
                    y1={spY}
                    y2={spY}
                    stroke="#7fd6c2"
                    strokeWidth="1.5"
                    strokeDasharray="5 4"
                  />
                  <text x={chartW - padR - 4} y={spY - 5} textAnchor="end" fontSize="10" fill="#7fd6c2" fontFamily="JetBrains Mono, monospace">
                    Setpoint 34.0°F
                  </text>

                  {/* Actual temp line */}
                  <path
                    d={tempPath}
                    fill="none"
                    stroke={isFaultVisible ? '#f08080' : '#ffc65c'}
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  {trend.map((pt, i) => (
                    <circle
                      key={pt.minute}
                      cx={xFor(i)}
                      cy={yFor(pt.tempF)}
                      r="3"
                      fill={isFaultVisible ? '#f08080' : '#ffc65c'}
                    />
                  ))}

                  {trend
                    .filter((_, i) => i % 2 === 0)
                    .map((pt, idx) => (
                      <text
                        key={pt.minute}
                        x={xFor(idx * 2)}
                        y={chartH - 8}
                        textAnchor="middle"
                        fontSize="10"
                        fill="#9eb1bf"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {pt.label}
                      </text>
                    ))}
                </svg>
              </div>
            </div>

            {/* HMI vs PLC Tag Mismatch */}
            <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-[#e8eef2]">
                HMI Display vs. Live PLC Tags
              </h2>
              <p className="text-xs text-[#9eb1bf]">
                Compare what the operator screen shows against actual PLC valve command outputs at {latestPoint.label}.
              </p>

              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#4a6172]/40 text-[#9eb1bf]">
                    <th className="py-2 text-left font-medium">Zone Valve</th>
                    <th className="py-2 text-right font-medium">HMI Shows</th>
                    <th className="py-2 text-right font-medium">PLC Output</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#4a6172]/30 font-mono tabular-nums">
                  <tr>
                    <td className="py-2.5 text-[#e8eef2]">Lower Jacket</td>
                    <td className="py-2.5 text-right text-[#7fd6c2]">{latestPoint.hmiLowerDisplay}%</td>
                    <td
                      className={`py-2.5 text-right font-semibold ${
                        latestPoint.hmiLowerDisplay !== latestPoint.lowerValveCmd ? 'text-[#f08080]' : 'text-[#7fd6c2]'
                      }`}
                    >
                      {latestPoint.lowerValveCmd}%
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 text-[#e8eef2]">Upper Jacket</td>
                    <td className="py-2.5 text-right text-[#9eb1bf]">{latestPoint.hmiUpperDisplay}%</td>
                    <td
                      className={`py-2.5 text-right font-semibold ${
                        latestPoint.hmiUpperDisplay !== latestPoint.upperValveCmd ? 'text-[#f08080]' : 'text-[#7fd6c2]'
                      }`}
                    >
                      {latestPoint.upperValveCmd}%
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="pt-2 border-t border-[#4a6172]/30">
                {latestPoint.hmiLowerDisplay !== latestPoint.lowerValveCmd ? (
                  <StatusLabel tone="error" label="Tag mismatch detected" />
                ) : (
                  <StatusLabel tone="ok" label="HMI matches PLC outputs" />
                )}
              </div>

              <div className="text-xs text-[#9eb1bf] space-y-1 pt-2 border-t border-[#4a6172]/30">
                <div className="font-medium text-[#e8eef2]">Field Check: Pneumatic Lines</div>
                <p>Physical tubing verified 2026-12-23: Lower coil actuator matches tag <span className="font-mono text-[#e8eef2]">FV03_VLV_LOW</span>; Upper coil actuator matches <span className="font-mono text-[#e8eef2]">FV03_VLV_UP</span>.</p>
              </div>
            </div>
          </div>

          {/* Change Log Diff */}
          <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[#e8eef2]">
                Software Change Log · Release v2.4.1 (2026-12-14)
              </h2>
              <span className="text-xs text-[#9eb1bf]">Illustrative PLC expression diff</span>
            </div>
            <pre className="bg-[#0e171f] border border-[#4a6172]/50 rounded-md p-4 text-xs font-mono overflow-x-auto leading-relaxed">
{`// Previous (v2.4.0) — matched physical manifold & HMI
FV03_VLV_LOW.CMD := COOL_DEMAND;
FV03_VLV_UP.CMD  := IF (FILL_PCT > 65.0) THEN COOL_DEMAND * 0.7 ELSE 0.0;

// Deployed (v2.4.1) — hard-coded expression overwritten!
`}<span className="text-[#f08080]">{`- FV03_VLV_LOW.CMD := IF (FILL_PCT > 65.0) THEN COOL_DEMAND * 0.7 ELSE 0.0;
- FV03_VLV_UP.CMD  := COOL_DEMAND;`}</span>{`
`}<span className="text-[#7fd6c2]">{fixApplied ? '+ [RESTORED] FV03_VLV_LOW.CMD := COOL_DEMAND;  FV03_VLV_UP.CMD := (FILL_PCT > 65 ? 0.7*COOL_DEMAND : 0);' : '+ Click "Apply expression fix" above to restore intended mapping.'}</span>
            </pre>
          </div>
        </div>
      )}

      {/* Screen 3: Hypotheses */}
      {subTab === 'hypotheses' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#e8eef2]">Rule hypotheses in or out</h2>
              <p className="text-sm text-[#9eb1bf]">
                Based on the evidence board, mark each candidate cause. Explanations appear after each selection.
              </p>
            </div>
            {correctRuledIn && (
              <button
                type="button"
                onClick={() => setSubTab('resolution')}
                className="px-4 py-2 text-xs font-semibold rounded-md bg-[#7fd6c2] text-[#0e171f] cursor-pointer"
              >
                Proceed to resolution
              </button>
            )}
          </div>

          <div className="space-y-3">
            {HYPOTHESES.map((h) => {
              const choice = decisions[h.id];
              const isCorrect = choice !== 'unreviewed' && choice === h.correctOutcome;
              return (
                <div
                  key={h.id}
                  className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-display text-sm sm:text-base font-semibold text-[#e8eef2]">{h.title}</h3>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setDecisions((d) => ({ ...d, [h.id]: 'in' }))}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                          choice === 'in'
                            ? 'bg-[#7fd6c2] text-[#0e171f] border-[#7fd6c2]'
                            : 'bg-[#0e171f] text-[#e8eef2] border-[#4a6172] hover:border-[#7fd6c2]'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Rule in</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDecisions((d) => ({ ...d, [h.id]: 'out' }))}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                          choice === 'out'
                            ? 'bg-[#ffc65c] text-[#0e171f] border-[#ffc65c]'
                            : 'bg-[#0e171f] text-[#e8eef2] border-[#4a6172] hover:border-[#ffc65c]'
                        }`}
                      >
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Rule out</span>
                      </button>
                    </div>
                  </div>

                  {choice !== 'unreviewed' && (
                    <div className="pt-2 border-t border-[#4a6172]/30 space-y-1.5">
                      <StatusLabel
                        tone={isCorrect ? 'ok' : 'warn'}
                        label={
                          isCorrect
                            ? 'Matches evidence'
                            : `Re-check evidence (expected: Rule ${h.correctOutcome})`
                        }
                      />
                      <p className="text-sm text-[#e8eef2] leading-relaxed">{h.whyFailsOrHolds}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Screen 4: Resolution & Printable KB */}
      {subTab === 'resolution' && (
        <div className="space-y-5">
          <div className="no-print flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#e8eef2]">Resolution &amp; Knowledge Base Article</h2>
              <p className="text-sm text-[#9eb1bf]">Apply the fix to confirm cooling recovery, then print or save this KB article.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFixApplied(true)}
                className="px-3.5 py-2 text-xs font-semibold rounded-md bg-[#7fd6c2] text-[#0e171f] cursor-pointer"
              >
                {fixApplied ? 'Fix verified active' : 'Apply fix to FV-03'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-[#4a6172] text-[#e8eef2] hover:border-[#ffc65c] cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Print KB article</span>
              </button>
            </div>
          </div>

          <article className="print-card bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-6 sm:p-8 space-y-6">
            <header className="border-b border-[#4a6172]/40 pb-4 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className="text-xs font-mono text-[#9eb1bf]">KB-CELLAR-014 · Foothill Fermentation Co. (Synthetic)</p>
                <h3 className="font-display text-2xl font-semibold text-[#e8eef2] mt-1">
                  Partial-Fill Cooling Failure After PLC Valve-Expression Overwrite
                </h3>
              </div>
              <StatusLabel tone={fixApplied ? 'ok' : 'warn'} label={fixApplied ? 'Fix applied' : 'Pending fix'} />
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm leading-relaxed">
              <div className="space-y-2">
                <h4 className="font-display text-sm font-semibold text-[#ffc65c]">Root Cause</h4>
                <p>
                  Software update v2.4.1 overwrote a hard-coded cooling split expression for FV-03, swapping the outputs
                  for <span className="font-mono">FV03_VLV_LOW</span> and <span className="font-mono">FV03_VLV_UP</span>.
                  At ≤55% fill, only the lower jacket contacts product, so sending cooling demand to the upper jacket
                  failed to cool the beer. Because the HMI displayed legacy shadow tags instead of live PLC outputs,
                  operators saw 100% open on screen.
                </p>
              </div>
              <div className="space-y-2">
                <h4 className="font-display text-sm font-semibold text-[#7fd6c2]">Corrective Fix</h4>
                <p>
                  Restore the verified v2.4.0 valve expression in the PLC, re-bind HMI valve graphics directly to the
                  output tags (no shadow expressions), and version-lock tank template parameters in source control.
                </p>
              </div>
              <div className="space-y-2">
                <h4 className="font-display text-sm font-semibold text-[#e8eef2]">Verification</h4>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Confirmed pneumatic actuator stroke matches tag on both lower and upper coils.</li>
                  <li>Ran 50% fill step test: end temperature reached {simulateCaseFileTrend(50, true).at(-1)?.tempF.toFixed(1)}°F (setpoint 34.0°F).</li>
                  <li>Verified HMI valve percentage matches live PLC output tags (0% mismatch).</li>
                </ul>
              </div>
              <div className="space-y-2">
                <h4 className="font-display text-sm font-semibold text-[#e8eef2]">Prevention</h4>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Add automated HMI/PLC tag-mismatch alarm (threshold &gt; 5% for 60s).</li>
                  <li>Include a mandatory partial-fill (≤50%) test case in release commissioning checklists.</li>
                  <li>Eliminate hard-coded per-tank overrides in favor of parameterized tank objects.</li>
                </ul>
              </div>
            </div>
          </article>
        </div>
      )}
    </ModuleShell>
  );
}
