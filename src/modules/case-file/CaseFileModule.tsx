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
      'Ruled out: Adjacent fermenters FV-01 and FV-02 on the same header hold 34.0°F normally, and high-fill batches on FV-03 cool on schedule.',
  },
  {
    id: 'h2',
    title: 'Software display (HMI) out of sync with PLC tags',
    correctOutcome: 'out',
    whyFailsOrHolds:
      'Ruled out: Live PLC tags and HMI graphics both agree on the commanded lower-jacket opening. Following the signal past the cabinet is what revealed the mismatch.',
  },
  {
    id: 'h3',
    title: 'RTD temperature sensor reading drifted high',
    correctOutcome: 'out',
    whyFailsOrHolds:
      'Ruled out: A calibrated handheld probe in the FV-03 thermowell agrees within 0.2°F of the PLC value.',
  },
  {
    id: 'h4',
    title: 'Reversed pneumatic air lines after software update removed prior compensation',
    correctOutcome: 'in',
    whyFailsOrHolds:
      'Confirmed root cause: Physically reversed pneumatic air lines send the lower command to the upper jacket actuator and vice versa. A software update removed an earlier compensation, so both HMI and PLC report "lower open" while cooling only reaches the upper jacket. At ≤55% fill that jacket sits above the liquid line.',
  },
  {
    id: 'h5',
    title: 'Glycol strainer plugged on FV-03 return line',
    correctOutcome: 'out',
    whyFailsOrHolds:
      'Ruled out: Return strainer differential pressure is 2.1 psi (nominal < 5 psi), and cooling works normally on high-fill batches.',
  },
];

interface CaseFileModuleProps {
  onBackToPortfolio: () => void;
}

export function CaseFileModule({ onBackToPortfolio }: CaseFileModuleProps) {
  const meta = PORTFOLIO_MODULES.find((m) => m.id === 'case-file')!;
  const [shellTab, setShellTab] = useState<ShellTab>('demo');
  const [subTab, setSubTab] = useState<CaseSubTab>('ticket');
  const [fillPct, setFillPct] = useState<number>(50);
  const [fixApplied, setFixApplied] = useState<boolean>(false);
  const [causeRevealed, setCauseRevealed] = useState<boolean>(false);
  const [walkthroughMode, setWalkthroughMode] = useState<boolean>(false);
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
    setCauseRevealed(false);
    setWalkthroughMode(false);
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
  const canOpenResolution = correctRuledIn || walkthroughMode;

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
      experienceNote="I traced the cooling command from the screen through the PLC to the pneumatic lines. A software update had removed the workaround for reversed connections. In this simulation, the repair restores the intended valve response."
      simulatedBadge="Simulated temperature trend"
      howItWorks={{
        logic: [
          'HMI display and PLC output tags both agree on the commanded lower-jacket percentage (commanded open, not proof of physical valve movement).',
          'In this simulation, unfixed pneumatic lines route the lower command to the upper jacket actuator.',
          'At ≤55% fill (66 bbl model threshold; partial batch tested at 50% = 60 bbl), the upper jacket sits above the liquid line. At 95% fill (114 bbl representative full batch with headspace), the upper jacket is submerged and masks the fault.',
          'Recorded diagnosis is kept separate from the simulated repair: this model restores intended valve response without attributing who performed field repairs or software changes.',
        ],
        assumptions: [
          '120 bbl vessel: 50% fill = 60 bbl, 55% model threshold = 66 bbl, and 95% representative full batch = 114 bbl.',
          'Thermal response is simplified to illustrate partial-fill fault masking.',
        ],
        limits: [
          'All ticket IDs, batch volumes, dates, thresholds, and endpoint temperatures belong to this simulation.',
        ],
      }}
    >
      {/* Sub-navigation bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#4a6172]/40 pb-3">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Case file steps">
          {(
            [
              { id: 'ticket', label: '1. Symptom', Icon: FileText },
              { id: 'evidence', label: '2. Evidence', Icon: Activity },
              { id: 'hypotheses', label: `3. Hypotheses (${reviewedCount}/5)`, Icon: GitCompare },
              { id: 'resolution', label: walkthroughMode && !correctRuledIn ? '4. Walkthrough' : '4. Resolution', Icon: Wrench },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              role="tab"
              aria-selected={subTab === id}
              type="button"
              onClick={() => {
                if (id === 'resolution' && !correctRuledIn) setWalkthroughMode(true);
                setSubTab(id);
              }}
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
              ? 'Fix verified · Cooling restored'
              : isFaultVisible
                ? `Fault visible · ${fillPct}% fill`
                : `Fault masked · ${fillPct}% fill`
          }
        />
      </div>

      {/* Step 1: Symptom (no spoiler!) */}
      {subTab === 'ticket' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-mono text-[#9eb1bf]">Fictionalized Case · Tank FV-03 (120 bbl vessel)</p>
                <h2 className="font-display text-2xl font-semibold text-[#e8eef2] mt-1">
                  Why wouldn’t a half-filled tank cool?
                </h2>
              </div>
              <StatusLabel tone={fixApplied ? 'ok' : 'warn'} label={fixApplied ? 'Verified' : 'Open'} />
            </div>

            <div className="space-y-3 text-sm leading-relaxed text-[#e8eef2]">
              <p>
                On a 60 bbl partial batch (50% fill), beer stalled around 46–49°F during crash cool. Both the HMI
                screen and live PLC tags agreed the lower cooling jacket valve was commanded open. Yet representative
                full batches (114 bbl, 95% fill with headspace) cooled normally.
              </p>
              <p className="text-[#9eb1bf]">
                Which observation distinguishes a software command from actual physical valve travel? Inspect the
                evidence board to trace the signal past the cabinet.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setSubTab('evidence')}
                className="px-4 py-2 text-sm font-semibold rounded-md bg-[#ffc65c] text-[#0e171f] hover:bg-[#ffd480] transition-colors cursor-pointer"
              >
                Investigate
              </button>
              <button
                type="button"
                onClick={() => {
                  setWalkthroughMode(true);
                  setSubTab('resolution');
                }}
                className="px-4 py-2 text-sm font-medium rounded-md border border-[#4a6172] text-[#e8eef2] hover:border-[#7fd6c2] transition-colors cursor-pointer"
              >
                See the answer (walkthrough)
              </button>
            </div>
          </div>

          <aside className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-6 space-y-4">
            <h3 className="font-display text-base font-semibold text-[#e8eef2]">Case parameters</h3>
            <dl className="divide-y divide-[#4a6172]/30 text-sm">
              <div className="py-2.5 flex justify-between gap-2">
                <dt className="text-[#9eb1bf]">Vessel capacity</dt>
                <dd className="font-mono tabular-nums text-[#e8eef2]">120 bbl</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <dt className="text-[#9eb1bf]">Partial batch test</dt>
                <dd className="font-mono tabular-nums text-[#e8eef2]">60 bbl (50%)</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <dt className="text-[#9eb1bf]">Full batch test</dt>
                <dd className="font-mono tabular-nums text-[#e8eef2]">114 bbl (95%)</dd>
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

      {/* Step 2: Evidence Board */}
      {subTab === 'evidence' && (
        <div className="space-y-5">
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
              {fixApplied ? 'Revert repair (re-test fault)' : 'Simulate repair & compare trend'}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#e8eef2]">
                    FV-03 Temperature Trend (Simulated)
                  </h2>
                  <p className="text-xs text-[#9eb1bf]">
                    Toggle between 50% (60 bbl) and 95% (114 bbl) fill to see how full tanks masked the physical fault.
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

                  <path
                    d={tempPath}
                    fill="none"
                    stroke={isFaultVisible ? '#f08080' : '#ffc65c'}
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  {trend.map((pt, i) => (
                    <circle key={pt.minute} cx={xFor(i)} cy={yFor(pt.tempF)} r="3" fill={isFaultVisible ? '#f08080' : '#ffc65c'} />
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

            {/* Software Agreement vs Physical Field Check */}
            <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-[#e8eef2]">
                Software Indication vs. Field Check
              </h2>
              <p className="text-xs text-[#9eb1bf]">
                Both HMI and PLC agree at {latestPoint.label}. Compare the commanded zone against the physical actuator observation.
              </p>

              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#4a6172]/40 text-[#9eb1bf]">
                    <th className="py-2 text-left font-medium">Zone</th>
                    <th className="py-2 text-right font-medium">HMI / PLC Cmd</th>
                    <th className="py-2 text-right font-medium">Physical Obs.</th>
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
                  <StatusLabel tone="error" label="Observed actuator differs from command" />
                ) : (
                  <StatusLabel tone="ok" label="Observed actuator matches command" />
                )}
              </div>

              <div className="text-xs text-[#9eb1bf] space-y-2 pt-2 border-t border-[#4a6172]/30">
                <div className="font-medium text-[#e8eef2]">What explains this difference?</div>
                {causeRevealed || fixApplied ? (
                  <p>
                    I traced the cooling command from the screen through the PLC to the pneumatic lines. A software update
                    had removed the workaround for reversed connections, sending the lower command to the upper actuator.
                  </p>
                ) : (
                  <div className="space-y-2">
                    <p>
                      The screen and PLC agree Lower is commanded open, yet the Upper actuator moved. Test a fill change
                      or review the Hypotheses tab — or reveal the cause below.
                    </p>
                    <button
                      type="button"
                      onClick={() => setCauseRevealed(true)}
                      className="px-2.5 py-1 text-xs font-medium rounded border border-[#4a6172] text-[#e8eef2] hover:border-[#ffc65c] cursor-pointer"
                    >
                      Reveal cause
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Step 3: Hypotheses */}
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
                Open resolution
              </button>
            )}
          </div>

          <div className="space-y-3">
            {HYPOTHESES.map((h) => {
              const choice = decisions[h.id];
              const isCorrect = choice !== 'unreviewed' && choice === h.correctOutcome;
              return (
                <div key={h.id} className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-3">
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
                        label={isCorrect ? 'Matches evidence' : `Re-check evidence (expected: Rule ${h.correctOutcome})`}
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

      {/* Step 4: Resolution & KB */}
      {subTab === 'resolution' && (
        <div className="space-y-5">
          {!canOpenResolution ? null : (
            <>
              <div className="no-print flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#e8eef2]">
                    {walkthroughMode && !correctRuledIn ? 'Walkthrough (investigation skipped)' : 'Resolution & Knowledge Base Article'}
                  </h2>
                  <p className="text-sm text-[#9eb1bf]">
                    Apply the simulated fix to verify cooling recovery on the 50% fill trend, then print if helpful.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFixApplied(true)}
                    className="px-3.5 py-2 text-xs font-semibold rounded-md bg-[#7fd6c2] text-[#0e171f] cursor-pointer"
                  >
                    {fixApplied ? 'Repair verified active' : 'Simulate repair on FV-03'}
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
                    <p className="text-xs font-mono text-[#9eb1bf]">KB-CELLAR-014 · Fictionalized case summary</p>
                    <h3 className="font-display text-2xl font-semibold text-[#e8eef2] mt-1">
                      Partial-Fill Cooling Failure From Reversed Air Lines After Software Update
                    </h3>
                  </div>
                  <StatusLabel tone={fixApplied ? 'ok' : 'warn'} label={fixApplied ? 'Verified' : 'Pending verification'} />
                </header>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm leading-relaxed">
                  <div className="space-y-2">
                    <h4 className="font-display text-sm font-semibold text-[#ffc65c]">Recorded Diagnosis</h4>
                    <p>
                      I traced the cooling command from the screen through the PLC to the pneumatic lines. A software
                      update had removed the workaround for reversed connections. Both the HMI and PLC agreed the lower
                      valve was commanded open while cooling actually routed to the upper jacket—above the liquid line on
                      50% (60 bbl) batches.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <h4 className="font-display text-sm font-semibold text-[#7fd6c2]">Simulated Repair</h4>
                    <p>
                      In this simulation, the repair restores the intended valve response so the lower command actuates
                      the lower jacket. (The career record confirms the diagnosis without attributing who performed field
                      tubing changes or software updates.)
                    </p>
                  </div>
                  <div className="space-y-2">
                    <h4 className="font-display text-sm font-semibold text-[#e8eef2]">
                      {fixApplied ? 'Simulated Verification Results' : 'Expected Outcome (Apply Repair to Verify)'}
                    </h4>
                    <ul className="list-disc pl-5 space-y-1">
                      <li>Confirm physical actuator stroke at both jackets matches the commanded zone.</li>
                      {fixApplied ? (
                        <>
                          <li>
                            50% fill (60 bbl) simulated endpoint: <strong>{simulateCaseFileTrend(50, true).at(-1)?.tempF.toFixed(1)}°F</strong> vs 34.0°F target (faulty run ended at {simulateCaseFileTrend(50, false).at(-1)?.tempF.toFixed(1)}°F).
                          </li>
                          <li>
                            95% fill (114 bbl) comparison endpoint: {simulateCaseFileTrend(95, false).at(-1)?.tempF.toFixed(1)}°F (explains how full batches masked the fault).
                          </li>
                        </>
                      ) : (
                        <>
                          <li>Expected: 50% fill (60 bbl) cools toward the 34.0°F target once the lower actuator responds.</li>
                          <li>Click <em>Simulate repair on FV-03</em> above to generate simulated post-repair readings.</li>
                        </>
                      )}
                    </ul>
                  </div>
                  <div className="space-y-2">
                    <h4 className="font-display text-sm font-semibold text-[#e8eef2]">Prevention</h4>
                    <ul className="list-disc pl-5 space-y-1">
                      <li>Add a partial-fill (50% / 60 bbl) jacket test to post-update commissioning checks.</li>
                      <li>Label both ends of pneumatic tubing and document any software inversion workarounds.</li>
                    </ul>
                  </div>
                </div>
              </article>
            </>
          )}
        </div>
      )}
    </ModuleShell>
  );
}
