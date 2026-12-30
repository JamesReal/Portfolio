import { useMemo, useState } from 'react';
import { ModuleShell, type ShellTab } from '../../components/ModuleShell.tsx';
import { StatusLabel } from '../../components/StatusLabel.tsx';
import { PORTFOLIO_MODULES } from '../../data/modules.ts';
import { SHARED_DATASET } from '../../data/seed.ts';
import { buildProductionPlan, type PlannerScenario } from '../../lib/core.ts';

const SCENARIO_META: Array<{ id: PlannerScenario; label: string; detail: string }> = [
  { id: 'baseline', label: 'Baseline', detail: '6 fermenters active, supplied demand inputs, nominal lead times.' },
  { id: 'tank_down', label: 'FV-03 out of service', detail: '5 fermenters active for 12-week horizon.' },
  { id: 'late_hops', label: 'Late hop delivery (+14d)', detail: 'Hop replenishment shifts from day 19 to day 33.' },
  { id: 'ipa_spike', label: 'Canal IPA spike (+40%)', detail: 'Canal IPA demand rises 40% over baseline.' },
];

const PRODUCT_BAR_COLORS: Record<string, string> = {
  'ridge-lager': '#7fd6c2',
  'canal-ipa': '#ffc65c',
  'granite-stout': '#8faec4',
  'orchard-wheat': '#e6a67e',
};

interface PlannerModuleProps {
  onBackToPortfolio: () => void;
}

export function PlannerModule({ onBackToPortfolio }: PlannerModuleProps) {
  const meta = PORTFOLIO_MODULES.find((m) => m.id === 'planner')!;
  const [shellTab, setShellTab] = useState<ShellTab>('demo');
  const [upliftPct, setUpliftPct] = useState<number>(0);
  const [scenario, setScenario] = useState<PlannerScenario>('baseline');

  const handleReset = () => {
    setUpliftPct(0);
    setScenario('baseline');
  };

  const plan = useMemo(
    () =>
      buildProductionPlan(
        SHARED_DATASET.products,
        SHARED_DATASET.materials,
        SHARED_DATASET.tanks,
        upliftPct,
        scenario,
      ),
    [upliftPct, scenario],
  );

  const baselinePlan = useMemo(
    () =>
      buildProductionPlan(
        SHARED_DATASET.products,
        SHARED_DATASET.materials,
        SHARED_DATASET.tanks,
        upliftPct,
        'baseline',
      ),
    [upliftPct],
  );

  const fermenters = SHARED_DATASET.tanks.filter((t) => t.type === 'Fermenter');
  const shortageMaterials = plan.materials.filter((m) => m.shortageDay !== null);
  const hopsProj = plan.materials.find((m) => m.materialId === 'MAT-HOPS');
  const baseHopsProj = baselinePlan.materials.find((m) => m.materialId === 'MAT-HOPS');

  return (
    <ModuleShell
      meta={meta}
      activeTab={shellTab}
      onTabChange={setShellTab}
      onBackToPortfolio={onBackToPortfolio}
      onReset={handleReset}
      experienceNote="I planned production around available tanks and packaging requirements. Try taking a tank offline, then check which batches still have the materials they need."
      howItWorks={{
        logic: [
          'Tank capacity plan assigns 60–120 bbl batches greedily across active fermenters with a mandatory 1-day CIP cleaning gap after every batch.',
          'An automated verifier checks every interval including CIP gaps before rendering the zero-conflict badge.',
          'Material risk separates early-insufficient receipts (need additional supply) from late receipts (moving the receipt earlier covers part or all of the gap).',
        ],
        assumptions: [
          'Demand figures are supplied synthetic inputs adjusted by the uplift slider.',
          'One replenishment order (1.4× reorder point) arrives after effective lead time.',
        ],
        limits: [
          'Greedy tank heuristic does not perform global mixed-integer optimization or bright-tank/canning-line coupling.',
        ],
      }}
    >
      {/* Controls & Scenario Switcher */}
      <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {SCENARIO_META.map((sc) => (
              <button
                key={sc.id}
                type="button"
                aria-pressed={scenario === sc.id}
                onClick={() => setScenario(sc.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  scenario === sc.id
                    ? 'bg-[#ffc65c] text-[#0e171f] border-[#ffc65c]'
                    : 'bg-[#0e171f] text-[#e8eef2] border-[#4a6172] hover:border-[#7fd6c2]'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-3 text-xs">
            <span className="text-[#9eb1bf] whitespace-nowrap">Demand uplift:</span>
            <input
              type="range"
              min={-30}
              max={50}
              step={5}
              value={upliftPct}
              onChange={(e) => setUpliftPct(Number(e.target.value))}
              className="accent-[#ffc65c] w-28"
            />
            <span className="font-mono tabular-nums text-[#e8eef2] w-10 text-right">
              {upliftPct > 0 ? `+${upliftPct}%` : `${upliftPct}%`}
            </span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#4a6172]/30 text-xs">
          <span className="text-[#9eb1bf]">
            {SCENARIO_META.find((s) => s.id === scenario)?.detail}
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <StatusLabel
              tone={!plan.invariants.hasDoubleBooking ? 'ok' : 'error'}
              label={plan.invariants.hasDoubleBooking ? 'Double-booking found' : 'Zero double-bookings'}
            />
            <StatusLabel
              tone={!plan.invariants.hasCipViolation ? 'ok' : 'error'}
              label={plan.invariants.hasCipViolation ? 'CIP gap violated' : '1-day CIP gaps verified'}
            />
          </div>
        </div>
      </div>

      {/* Explicit late-hop impact banner with delta vs baseline (R2-07) */}
      {scenario === 'late_hops' && hopsProj && baseHopsProj && (
        <div className="bg-[#17232e] border border-[#ffc65c]/60 rounded-lg px-4 py-3 text-xs text-[#e8eef2] flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong className="text-[#ffc65c]">Late hop impact (+{hopsProj.replenishmentDay - baseHopsProj.replenishmentDay} days vs baseline):</strong>{' '}
            receipt moves from day {baseHopsProj.replenishmentDay + 1} to day {hopsProj.replenishmentDay + 1}.
            {hopsProj.shortageDay !== null
              ? ` Both dates miss the first shortfall on day ${hopsProj.shortageDay + 1} (first affected: ${hopsProj.firstAffectedBatchId ?? 'batch'}), adding ${hopsProj.replenishmentDay - baseHopsProj.replenishmentDay} extra days of exposure.`
              : ' No added shortage in this uplift window.'}
            {' '}Tank output stays unchanged because this view shows tank capacity against supplied demand.
          </span>
        </div>
      )}

      {/* Scenario Comparison Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-4 space-y-1">
          <div className="text-xs text-[#9eb1bf]">Supplied 12-week demand</div>
          <div className="font-display text-2xl font-semibold tabular-nums text-[#e8eef2]">
            {plan.totalDemandBbl.toLocaleString()} bbl
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#9eb1bf]">
            vs baseline {baselinePlan.totalDemandBbl.toLocaleString()} bbl
          </div>
        </div>
        <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-4 space-y-1">
          <div className="text-xs text-[#9eb1bf]">Tank capacity plan</div>
          <div className="font-display text-2xl font-semibold tabular-nums text-[#7fd6c2]">
            {plan.totalScheduledBbl.toLocaleString()} bbl
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#9eb1bf]">
            {plan.schedule.length} batches · materials flag risk below
          </div>
        </div>
        <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-4 space-y-1">
          <div className="text-xs text-[#9eb1bf]">Capacity gap (unmet)</div>
          <div className={`font-display text-2xl font-semibold tabular-nums ${plan.totalUnmetBbl > 0 ? 'text-[#f08080]' : 'text-[#7fd6c2]'}`}>
            {plan.totalUnmetBbl.toLocaleString()} bbl
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#9eb1bf]">
            vs baseline {baselinePlan.totalUnmetBbl.toLocaleString()} bbl
          </div>
        </div>
        <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-4 space-y-1">
          <div className="text-xs text-[#9eb1bf]">Materials at risk</div>
          <div className={`font-display text-2xl font-semibold tabular-nums ${shortageMaterials.length > 0 ? 'text-[#ffc65c]' : 'text-[#7fd6c2]'}`}>
            {shortageMaterials.length} / {plan.materials.length}
          </div>
          <div className="text-[11px] text-[#9eb1bf]">
            {shortageMaterials.length > 0
              ? 'See recovery table below'
              : 'All stock covers horizon'}
          </div>
        </div>
      </div>

      {/* Tank Schedule Gantt Timeline */}
      <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-[#e8eef2]">
              12-Week Fermenter Capacity Plan (with 1-day CIP gaps)
            </h2>
            <p className="text-xs text-[#9eb1bf]">Gray gap after every batch reserves the mandatory 1-day CIP turnaround.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#9eb1bf]">
            {SHARED_DATASET.products.map((p) => (
              <span key={p.id} className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: PRODUCT_BAR_COLORS[p.id] }} />
                {p.name}
              </span>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto space-y-2.5" aria-label="Fermenter Gantt schedule timeline">
          <div className="min-w-[680px] pl-16 grid grid-cols-12 text-[10px] font-mono text-[#9eb1bf]">
            {Array.from({ length: 12 }, (_, i) => (
              <span key={i} className="text-left border-l border-[#4a6172]/30 pl-1">W{i + 1}</span>
            ))}
          </div>

          {fermenters.map((tank) => {
            const isDown = plan.disabledTank === tank.id;
            const tankBatches = plan.schedule.filter((s) => s.tankId === tank.id);
            return (
              <div key={tank.id} className="min-w-[680px] flex items-center gap-2">
                <div className="w-14 shrink-0 text-xs font-mono text-[#e8eef2]">{tank.id}</div>
                <div className="relative flex-1 h-8 bg-[#0e171f] border border-[#4a6172]/40 rounded overflow-hidden">
                  {isDown ? (
                    <div className="h-full flex items-center justify-center text-xs text-[#f08080]">
                      Out of service (Scenario: FV-03 maintenance)
                    </div>
                  ) : (
                    tankBatches.map((b) => {
                      const leftPct = (b.startDay / plan.horizonDays) * 100;
                      const widthPct = ((b.endDay - b.startDay) / plan.horizonDays) * 100;
                      const cipLeftPct = (b.endDay / plan.horizonDays) * 100;
                      const cipWidthPct = (1 / plan.horizonDays) * 100;
                      return (
                        <div key={b.id}>
                          <div
                            title={`${b.id}: ${b.productName} (${b.volumeBbl} bbl, days ${b.startDay + 1}–${b.endDay})`}
                            className="absolute top-1 bottom-1 rounded-sm flex items-center px-1.5 text-[10px] font-medium text-[#0e171f] truncate"
                            style={{
                              left: `${leftPct}%`,
                              width: `${Math.max(1.5, widthPct)}%`,
                              backgroundColor: PRODUCT_BAR_COLORS[b.productId] ?? '#7fd6c2',
                            }}
                          >
                            {b.productName.split(' ')[0]}
                          </div>
                          {b.endDay < plan.horizonDays && (
                            <div
                              title={`CIP gap on ${tank.id} (day ${b.endDay + 1})`}
                              className="absolute top-1 bottom-1 bg-[#4a6172]/50"
                              style={{ left: `${cipLeftPct}%`, width: `${Math.max(0.6, cipWidthPct)}%` }}
                            />
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Product Capacity Gap + Material Shortages with First Affected Batch & Recovery */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-3">
          <h2 className="font-display text-base font-semibold text-[#e8eef2]">Supplied Demand vs. Capacity Plan</h2>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#4a6172]/40 text-[#9eb1bf]">
                <th className="py-2 text-left font-medium">Product</th>
                <th className="py-2 text-right font-medium">Demand</th>
                <th className="py-2 text-right font-medium">Planned</th>
                <th className="py-2 text-right font-medium">Gap</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#4a6172]/25 font-mono tabular-nums">
              {plan.demandByProduct.map((d) => (
                <tr key={d.productId}>
                  <td className="py-2.5 font-sans text-[#e8eef2]">{d.productName}</td>
                  <td className="py-2.5 text-right text-[#e8eef2]">{d.demandBbl.toLocaleString()}</td>
                  <td className="py-2.5 text-right text-[#7fd6c2]">{d.scheduledBbl.toLocaleString()}</td>
                  <td className={`py-2.5 text-right font-semibold ${d.unmetBbl > 0 ? 'text-[#f08080]' : 'text-[#9eb1bf]'}`}>
                    {d.unmetBbl.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="xl:col-span-7 bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-3">
          <h2 className="font-display text-base font-semibold text-[#e8eef2]">Material Risks, First Affected Batch &amp; Recovery</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#4a6172]/40 text-[#9eb1bf]">
                  <th className="py-2 text-left font-medium">Material</th>
                  <th className="py-2 text-right font-medium">Receipt</th>
                  <th className="py-2 text-left font-medium pl-3">Status</th>
                  <th className="py-2 text-left font-medium pl-3">Recovery Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#4a6172]/25">
                {plan.materials.map((m) => (
                  <tr key={m.materialId}>
                    <td className="py-2.5 text-[#e8eef2] whitespace-nowrap">{m.name}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-[#9eb1bf] whitespace-nowrap">
                      Day {m.replenishmentDay + 1}
                    </td>
                    <td className="py-2.5 pl-3 whitespace-nowrap">
                      {m.shortageDay !== null ? (
                        <StatusLabel
                          tone={m.shortageClass === 'early_insufficient' ? 'error' : 'warn'}
                          label={
                            m.shortageClass === 'early_insufficient'
                              ? `Add supply · day ${m.shortageDay + 1} (${m.firstAffectedBatchId ?? ''})`
                              : m.shortageClass === 'late_sufficient'
                                ? `Late receipt · day ${m.shortageDay + 1} (${m.firstAffectedBatchId ?? ''})`
                                : `Late + short · day ${m.shortageDay + 1} (${m.firstAffectedBatchId ?? ''})`
                          }
                        />
                      ) : (
                        <StatusLabel tone="ok" label="Covered" />
                      )}
                    </td>
                    <td className="py-2.5 pl-3 text-[#9eb1bf] min-w-[240px]">{m.recoveryAction}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </ModuleShell>
  );
}
