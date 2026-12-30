import { useMemo, useState } from 'react';
import { Code2 } from 'lucide-react';
import { ModuleShell, type ShellTab } from '../../components/ModuleShell.tsx';
import { PORTFOLIO_MODULES } from '../../data/modules.ts';
import { SHARED_DATASET } from '../../data/seed.ts';
import { KPI_CUTOFF_DAY, computeOpsKpis } from '../../lib/core.ts';

interface OpsKpiModuleProps {
  onBackToPortfolio: () => void;
}

export function OpsKpiModule({ onBackToPortfolio }: OpsKpiModuleProps) {
  const meta = PORTFOLIO_MODULES.find((m) => m.id === 'ops-kpi')!;
  const [shellTab, setShellTab] = useState<ShellTab>('demo');
  const [daysWindow, setDaysWindow] = useState<30 | 60 | 90>(90);
  const [productId, setProductId] = useState<string>('ALL');
  const [tankId, setTankId] = useState<string>('ALL');

  const [sqlTrendOpen, setSqlTrendOpen] = useState(false);
  const [sqlParetoOpen, setSqlParetoOpen] = useState(false);
  const [sqlKpiOpen, setSqlKpiOpen] = useState(false);

  const handleReset = () => {
    setDaysWindow(90);
    setProductId('ALL');
    setTankId('ALL');
    setSqlTrendOpen(false);
    setSqlParetoOpen(false);
    setSqlKpiOpen(false);
  };

  const summary = useMemo(
    () =>
      computeOpsKpis(
        SHARED_DATASET.batches,
        SHARED_DATASET.events,
        SHARED_DATASET.tanks,
        { daysWindow, productId, tankId },
      ),
    [daysWindow, productId, tankId],
  );

  // Build weekly volume trend sorted numerically by weekIndex (completed batches through cutoff)
  const intervalEnd = KPI_CUTOFF_DAY + 1;
  const minDay = Math.max(0, intervalEnd - daysWindow);
  const weeklyTrend = useMemo(() => {
    const buckets = new Map<number, { planned: number; actual: number; count: number }>();
    for (const b of summary.completedBatches) {
      const weekNum = Math.max(1, Math.floor((Math.max(b.endDay, minDay) - minDay) / 7) + 1);
      const prev = buckets.get(weekNum) ?? { planned: 0, actual: 0, count: 0 };
      buckets.set(weekNum, {
        planned: Math.round((prev.planned + b.plannedVolumeBbl) * 10) / 10,
        actual: Math.round((prev.actual + b.actualVolumeBbl) * 10) / 10,
        count: prev.count + 1,
      });
    }
    return Array.from(buckets.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([weekNum, info]) => ({ weekNum, week: `W${weekNum}`, ...info }));
  }, [summary.completedBatches, minDay]);

  const whereClauses = [
    `b.end_day >= ${minDay} AND b.start_day <= ${KPI_CUTOFF_DAY}`,
    productId !== 'ALL' ? `b.product_id = '${productId}'` : null,
    tankId !== 'ALL' ? `b.tank_id = '${tankId}'` : null,
  ].filter(Boolean);
  const whereSql = whereClauses.join('\n  AND ');

  // R2-03: Separate completed yield, due delivery attainment, and WIP; pre-aggregate downtime per batch
  const kpiSql = `-- PostgreSQL dialect · Illustrative query anchored to cutoff day ${KPI_CUTOFF_DAY} (${SHARED_DATASET.endDate})
WITH filtered_batches AS (
  SELECT b.*
  FROM batches b
  WHERE ${whereSql}
),
downtime_per_batch AS (
  SELECT
    e.batch_id,
    SUM(e.duration_hours) AS downtime_hours
  FROM events e
  WHERE e.event_type = 'Downtime'
    AND e.event_day BETWEEN ${minDay} AND ${KPI_CUTOFF_DAY}
  GROUP BY e.batch_id
)
SELECT
  ROUND(
    100.0 * SUM(b.actual_volume_bbl) FILTER (WHERE b.status IN ('Completed', 'Delayed') AND b.end_day <= ${KPI_CUTOFF_DAY})
    / NULLIF(SUM(b.planned_volume_bbl) FILTER (WHERE b.status IN ('Completed', 'Delayed') AND b.end_day <= ${KPI_CUTOFF_DAY}), 0),
    1
  ) AS finished_yield_pct,
  ROUND(
    100.0 * SUM(CASE WHEN b.end_day <= ${KPI_CUTOFF_DAY} AND b.status IN ('Completed', 'Delayed') AND b.on_schedule THEN 1 ELSE 0 END)
    / NULLIF(COUNT(*) FILTER (WHERE b.end_day <= ${KPI_CUTOFF_DAY}), 0),
    1
  ) AS due_attainment_pct,
  COUNT(*) FILTER (WHERE b.status IN ('In Progress', 'Planned') OR b.end_day > ${KPI_CUTOFF_DAY}) AS wip_batches,
  ROUND(SUM(COALESCE(d.downtime_hours, 0)), 1) AS downtime_hours
FROM filtered_batches b
LEFT JOIN downtime_per_batch d ON d.batch_id = b.batch_id;`;

  // Sort numerically by week_num, format 'W' label last (completed batches through cutoff)
  const trendSql = `-- PostgreSQL dialect · Illustrative query (completed batches through ${SHARED_DATASET.endDate})
SELECT
  'W' || week_num AS week_label,
  ROUND(SUM(planned_volume_bbl), 1) AS planned_bbl,
  ROUND(SUM(actual_volume_bbl), 1) AS actual_bbl
FROM (
  SELECT
    (FLOOR((GREATEST(b.end_day, ${minDay}) - ${minDay}) / 7) + 1)::int AS week_num,
    b.planned_volume_bbl,
    b.actual_volume_bbl
  FROM batches b
  WHERE ${whereSql}
    AND b.status IN ('Completed', 'Delayed')
    AND b.end_day <= ${KPI_CUTOFF_DAY}
) t
GROUP BY week_num
ORDER BY week_num ASC;`;

  // JR-05: Include cumulative % window calculation
  const paretoSql = `-- PostgreSQL dialect · Illustrative query with cumulative window %
WITH by_cause AS (
  SELECT
    e.category,
    COUNT(*) AS event_count,
    ROUND(SUM(e.duration_hours), 1) AS downtime_hours
  FROM events e
  JOIN batches b ON b.batch_id = e.batch_id
  WHERE e.event_type = 'Downtime'
    AND e.event_day BETWEEN ${minDay} AND ${KPI_CUTOFF_DAY}
    AND ${whereSql}
  GROUP BY e.category
)
SELECT
  category,
  event_count,
  downtime_hours,
  ROUND(
    100.0 * SUM(downtime_hours) OVER (ORDER BY downtime_hours DESC, category ASC)
    / NULLIF(SUM(downtime_hours) OVER (), 0),
    1
  ) AS cumulative_pct
FROM by_cause
ORDER BY downtime_hours DESC, category ASC;`;

  const maxWeekly = Math.max(120, ...weeklyTrend.map((w) => Math.max(w.planned, w.actual)));
  const maxParetoHrs = Math.max(5, ...summary.pareto.map((p) => p.hours));

  return (
    <ModuleShell
      meta={meta}
      activeTab={shellTab}
      onTabChange={setShellTab}
      onBackToPortfolio={onBackToPortfolio}
      onReset={handleReset}
      experienceNote={`Window anchored to synthetic end date ${SHARED_DATASET.endDate}. SQL illustrates browser calculations (PostgreSQL dialect; not executed against a database).`}
      howItWorks={{
        logic: [
          `Finished yield counts only batches completed on or before ${SHARED_DATASET.endDate} (day ${KPI_CUTOFF_DAY}). Open or future batches show as work in progress (WIP) and never inflate yield or attainment.`,
          'Schedule attainment counts batches due by the cutoff date; overdue unfinished batches count as misses, and selections with zero due batches show N/A.',
          'Downtime events are pre-aggregated per batch inside a CTE before joining to batches, preventing fan-out double-counting.',
          'Tank utilization clips every batch interval to the selected window ending on the cutoff date.',
        ],
        assumptions: [
          `Last ${daysWindow}d counts back from the synthetic dataset cutoff date (${SHARED_DATASET.endDate}).`,
          'Completed batch rows reconcile directly to headline Planned and Actual barrel totals.',
        ],
        limits: [
          'SQL snippets are illustrative documentation matching the browser calculation (PostgreSQL dialect); they do not execute against a live database.',
        ],
      }}
    >
      {/* Filters */}
      <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1 bg-[#0e171f] p-1 rounded-md border border-[#4a6172]/50">
            {([30, 60, 90] as const).map((win) => (
              <button
                key={win}
                type="button"
                aria-pressed={daysWindow === win}
                onClick={() => setDaysWindow(win)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded cursor-pointer transition-colors ${
                  daysWindow === win ? 'bg-[#ffc65c] text-[#0e171f]' : 'text-[#9eb1bf] hover:text-[#e8eef2]'
                }`}
              >
                Last {win}d
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by product"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="px-3 py-1.5 rounded-md bg-[#0e171f] border border-[#4a6172] text-[#e8eef2]"
          >
            <option value="ALL">All products</option>
            {SHARED_DATASET.products.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>

          <select
            aria-label="Filter by tank"
            value={tankId}
            onChange={(e) => setTankId(e.target.value)}
            className="px-3 py-1.5 rounded-md bg-[#0e171f] border border-[#4a6172] text-[#e8eef2]"
          >
            <option value="ALL">All tanks</option>
            {SHARED_DATASET.tanks.map((t) => (
              <option key={t.id} value={t.id}>{t.id} ({t.type})</option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setSqlKpiOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#4a6172] text-[#e8eef2] hover:border-[#7fd6c2] cursor-pointer"
        >
          <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{sqlKpiOpen ? 'Hide KPI SQL' : 'Show SQL'}</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-1.5">
          <div className="text-xs text-[#9eb1bf]">Finished yield</div>
          <div className="font-display text-3xl font-semibold text-[#7fd6c2] tabular-nums">
            {summary.yieldPct !== null ? `${summary.yieldPct.toFixed(1)}%` : 'N/A'}
          </div>
          <div className="text-[11px] font-mono text-[#9eb1bf] tabular-nums">
            {summary.completedBatches.length === 0
              ? `0 completed · ${summary.wipBatches.length} in progress`
              : `${summary.totalActualBbl.toLocaleString()} / ${summary.totalPlannedBbl.toLocaleString()} bbl (${summary.completedBatches.length} ${summary.completedBatches.length === 1 ? 'batch' : 'batches'})`}
          </div>
        </div>
        <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-1.5">
          <div className="text-xs text-[#9eb1bf]">Downtime</div>
          <div className="font-display text-3xl font-semibold text-[#ffc65c] tabular-nums">
            {summary.totalDowntimeHours.toFixed(1)} hrs
          </div>
          <div className="text-[11px] font-mono text-[#9eb1bf] tabular-nums">
            pre-aggregated · {summary.downtimeEvents.length} {summary.downtimeEvents.length === 1 ? 'event' : 'events'}
          </div>
        </div>
        <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-1.5">
          <div className="text-xs text-[#9eb1bf]">Schedule attainment (due ≤ Dec 29)</div>
          <div className="font-display text-3xl font-semibold text-[#e8eef2] tabular-nums">
            {summary.scheduleAttainmentPct !== null ? `${summary.scheduleAttainmentPct.toFixed(1)}%` : 'N/A'}
          </div>
          <div className="text-[11px] font-mono text-[#9eb1bf] tabular-nums">
            {summary.dueBatches.length === 0
              ? `0 due · ${summary.wipBatches.length} open (future)`
              : `${summary.onScheduleCount} / ${summary.dueBatches.length} due ${summary.dueBatches.length === 1 ? 'batch' : 'batches'}${summary.overdueOpenCount > 0 ? ` (${summary.overdueOpenCount} overdue)` : ''}`}
          </div>
        </div>
        <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-1.5">
          <div className="text-xs text-[#9eb1bf]">Tank utilization (clipped to cutoff)</div>
          <div className="font-display text-3xl font-semibold text-[#e8eef2] tabular-nums">
            {summary.tankUtilizationPct.toFixed(1)}%
          </div>
          <div className="text-[11px] font-mono text-[#9eb1bf] tabular-nums">
            {summary.occupiedTankDays}d / ({tankId === 'ALL' ? SHARED_DATASET.tanks.length : 1} × {daysWindow}d)
          </div>
        </div>
      </div>

      {summary.wipBatches.length > 0 && (
        <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg px-4 py-2.5 text-xs text-[#9eb1bf]">
          <strong className="text-[#e8eef2]">Work in progress (excluded from finished yield):</strong>{' '}
          {summary.wipBatches.length} open {summary.wipBatches.length === 1 ? 'batch' : 'batches'} ({summary.wipBatches.map((b) => `${b.id} through ${b.endDate}`).join(', ')}).
        </div>
      )}

      {sqlKpiOpen && (
        <pre className="bg-[#0e171f] border border-[#4a6172]/60 rounded-lg p-4 text-xs font-mono text-[#7fd6c2] overflow-x-auto leading-relaxed">
          {kpiSql}
        </pre>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-[#e8eef2]">Weekly Output Trend (bbl)</h2>
              <p className="text-xs text-[#9eb1bf]">Sorted numerically by week index (W9 before W10)</p>
            </div>
            <button
              type="button"
              onClick={() => setSqlTrendOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded border border-[#4a6172] text-[#e8eef2] hover:border-[#7fd6c2] cursor-pointer"
            >
              <Code2 className="h-3 w-3" aria-hidden="true" />
              <span>{sqlTrendOpen ? 'Hide SQL' : 'Show SQL'}</span>
            </button>
          </div>
          {weeklyTrend.length === 0 ? (
            <p className="text-xs text-[#9eb1bf] py-12 text-center">No completed batches through {SHARED_DATASET.endDate} in current filter.</p>
          ) : (
            <div className="overflow-x-auto">
              <svg viewBox="0 0 520 200" className="w-full h-auto min-w-[360px]" role="img" aria-label="Weekly planned versus actual barrel volume">
                {weeklyTrend.map((w, idx) => {
                  const slotW = 470 / Math.max(1, weeklyTrend.length);
                  const xBase = 36 + idx * slotW;
                  const barW = Math.max(6, Math.min(18, slotW * 0.34));
                  const pH = (w.planned / maxWeekly) * 145;
                  const aH = (w.actual / maxWeekly) * 145;
                  return (
                    <g key={w.weekNum}>
                      <rect x={xBase} y={165 - pH} width={barW} height={pH} fill="#4a6172" rx="2" />
                      <rect x={xBase + barW + 2} y={165 - aH} width={barW} height={aH} fill="#7fd6c2" rx="2" />
                      <text x={xBase + barW} y="184" textAnchor="middle" fontSize="10" fill="#9eb1bf" fontFamily="JetBrains Mono, monospace">
                        {w.week}
                      </text>
                    </g>
                  );
                })}
                <line x1="32" x2="508" y1="165" y2="165" stroke="#4a6172" strokeOpacity="0.6" />
              </svg>
              <div className="flex items-center gap-4 text-[11px] text-[#9eb1bf] mt-1">
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#4a6172]" /> Planned</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#7fd6c2]" /> Actual</span>
              </div>
            </div>
          )}
          {sqlTrendOpen && (
            <pre className="bg-[#0e171f] border border-[#4a6172]/50 rounded p-3 text-[11px] font-mono text-[#7fd6c2] overflow-x-auto leading-relaxed">
              {trendSql}
            </pre>
          )}
        </div>

        <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-[#e8eef2]">Downtime Pareto</h2>
              <p className="text-xs text-[#9eb1bf]">Hours lost by cause &amp; cumulative %</p>
            </div>
            <button
              type="button"
              onClick={() => setSqlParetoOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded border border-[#4a6172] text-[#e8eef2] hover:border-[#7fd6c2] cursor-pointer"
            >
              <Code2 className="h-3 w-3" aria-hidden="true" />
              <span>{sqlParetoOpen ? 'Hide SQL' : 'Show SQL'}</span>
            </button>
          </div>

          {summary.pareto.length === 0 ? (
            <p className="text-xs text-[#9eb1bf] py-12 text-center">Zero downtime events in current filter.</p>
          ) : (
            <div className="space-y-3 pt-1">
              {summary.pareto.map((item) => (
                <div key={item.category} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#e8eef2] truncate">{item.category}</span>
                    <span className="font-mono tabular-nums text-[#9eb1bf] shrink-0">
                      {item.hours.toFixed(1)}h · {item.sharePct}% (cum {item.cumulativePct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-[#0e171f] rounded overflow-hidden">
                    <div
                      className="h-full bg-[#ffc65c]"
                      style={{ width: `${Math.max(4, (item.hours / maxParetoHrs) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {sqlParetoOpen && (
            <pre className="bg-[#0e171f] border border-[#4a6172]/50 rounded p-3 text-[11px] font-mono text-[#7fd6c2] overflow-x-auto leading-relaxed">
              {paretoSql}
            </pre>
          )}
        </div>
      </div>

      {/* Empty selection shows no fabricated recommendation */}
      {summary.filteredBatches.length > 0 && summary.pareto.length > 0 && (
        <section className="bg-[#17232e] border border-[#ffc65c]/50 rounded-lg p-5 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#ffc65c]">What I’d check next</h2>
            <span className="text-xs text-[#9eb1bf]">Rule-based output from filtered Pareto</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div>
              <div className="text-xs text-[#9eb1bf] mb-1">Largest loss</div>
              <p className="text-[#e8eef2] font-medium">{summary.recommendation.largestLoss}</p>
            </div>
            <div>
              <div className="text-xs text-[#9eb1bf] mb-1">Evidence</div>
              <p className="text-[#e8eef2]">{summary.recommendation.evidence}</p>
            </div>
            <div>
              <div className="text-xs text-[#9eb1bf] mb-1">Proposed check</div>
              <p className="text-[#7fd6c2]">{summary.recommendation.proposedTest}</p>
            </div>
          </div>
        </section>
      )}

      {/* Underlying Batch Rows */}
      <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#4a6172]/40 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-[#e8eef2]">
            Underlying Batch Rows ({summary.filteredBatches.length} {summary.filteredBatches.length === 1 ? 'batch' : 'batches'})
          </span>
          <span className="font-mono tabular-nums text-[#9eb1bf]">
            Completed totals: Planned {summary.totalPlannedBbl} bbl · Actual {summary.totalActualBbl} bbl
          </span>
        </div>
        <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-[#17232e] border-b border-[#4a6172]/40 text-[#9eb1bf]">
              <tr>
                <th className="px-4 py-2 text-left font-medium">Batch</th>
                <th className="px-4 py-2 text-left font-medium">Product</th>
                <th className="px-4 py-2 text-left font-medium">Tank</th>
                <th className="px-4 py-2 text-left font-medium">Dates</th>
                <th className="px-4 py-2 text-right font-medium">Planned (bbl)</th>
                <th className="px-4 py-2 text-right font-medium">Actual (bbl)</th>
                <th className="px-4 py-2 text-left font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#4a6172]/25 font-mono tabular-nums">
              {summary.filteredBatches.map((b) => (
                <tr key={b.id} className="hover:bg-[#1c2a37]/60">
                  <td className="px-4 py-2 text-[#e8eef2]">{b.id}</td>
                  <td className="px-4 py-2 font-sans text-[#e8eef2]">{b.productName}</td>
                  <td className="px-4 py-2 text-[#7fd6c2]">{b.tankId}</td>
                  <td className="px-4 py-2 text-[#9eb1bf]">{b.startDate} → {b.endDate}</td>
                  <td className="px-4 py-2 text-right text-[#e8eef2]">{b.plannedVolumeBbl.toFixed(1)}</td>
                  <td className="px-4 py-2 text-right text-[#e8eef2]">{b.actualVolumeBbl.toFixed(1)}</td>
                  <td className="px-4 py-2 font-sans text-[#9eb1bf]">{b.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </ModuleShell>
  );
}
