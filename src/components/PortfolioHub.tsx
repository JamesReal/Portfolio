import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import {
  PORTFOLIO_AREAS,
  PORTFOLIO_MODULES,
  PORTFOLIO_SITE_URL,
  UNIFIED_PORTFOLIO_TOOLS,
  type ModuleId,
  type PortfolioArea,
} from '../data/modules.ts';
import { COMPANY_NAME, DATASET_SEED } from '../data/seed.ts';
import { ModulePreviewSvg } from './ModulePreviewSvg.tsx';

interface PortfolioHubProps {
  onLaunchModule: (id: Exclude<ModuleId, 'portfolio'>) => void;
}

export function PortfolioHub({ onLaunchModule }: PortfolioHubProps) {
  const [selectedArea, setSelectedArea] = useState<'ALL' | PortfolioArea>('ALL');

  const comingNext = PORTFOLIO_MODULES.filter((m) => !m.live);
  const visibleTools =
    selectedArea === 'ALL'
      ? UNIFIED_PORTFOLIO_TOOLS
      : UNIFIED_PORTFOLIO_TOOLS.filter((tool) => tool.area === selectedArea);

  return (
    <div className="min-h-screen bg-[#0e171f] text-[#e8eef2] flex flex-col">
      {/* Clean single-row top bar */}
      <header className="border-b border-[#4a6172]/60 bg-[#0e171f]/95 sticky top-0 z-20 backdrop-blur">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="font-display text-lg font-bold tracking-tight text-[#e8eef2] whitespace-nowrap shrink-0">
            James Real
          </a>
          <nav aria-label="Primary" className="hidden md:flex items-center gap-6 text-sm text-[#9eb1bf]">
            <a href="#modules" className="hover:text-[#e8eef2] transition-colors whitespace-nowrap shrink-0">Tools &amp; demos</a>
            <a href="#dataset" className="hover:text-[#e8eef2] transition-colors whitespace-nowrap shrink-0">Shared dataset</a>
          </nav>
          <a
            href={PORTFOLIO_SITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#ffc65c] text-[#0e171f] hover:bg-[#ffd480] transition-colors whitespace-nowrap shrink-0"
          >
            <span>Portfolio site</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </header>

      <main id="top" className="flex-1 mx-auto w-full max-w-[1280px] px-4 sm:px-6 py-10 sm:py-14 space-y-14">
        {/* Hero */}
        <section className="max-w-3xl space-y-5">
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.08] text-[#e8eef2] [text-wrap:balance]">
            Plant floor experience, turned into working tools.
          </h1>
          <p className="text-base sm:text-lg text-[#9eb1bf] leading-relaxed max-w-2xl">
            Twelve working operations, analytics, controls, and planning tools.
          </p>
        </section>

        {/* Area Filter + Unified Tools Grid */}
        <section id="modules" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#4a6172]/40 pb-4">
            <h2 className="font-display text-2xl font-semibold text-[#e8eef2]">Working tools ({visibleTools.length})</h2>
            <div className="flex flex-wrap items-center gap-1 bg-[#17232e] p-1 rounded-lg border border-[#4a6172]/50">
              <button
                type="button"
                onClick={() => setSelectedArea('ALL')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  selectedArea === 'ALL' ? 'bg-[#ffc65c] text-[#0e171f]' : 'text-[#9eb1bf] hover:text-[#e8eef2]'
                }`}
              >
                All areas
              </button>
              {PORTFOLIO_AREAS.map((area) => (
                <button
                  key={area}
                  type="button"
                  onClick={() => setSelectedArea(area)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    selectedArea === area ? 'bg-[#ffc65c] text-[#0e171f]' : 'text-[#9eb1bf] hover:text-[#e8eef2]'
                  }`}
                >
                  {area}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleTools.map((tool) => (
              <article
                key={tool.id}
                className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg overflow-hidden flex flex-col hover:border-[#7fd6c2] transition-colors"
              >
                <ModulePreviewSvg id={tool.id} alt={tool.previewAlt} />
                <div className="p-5 flex-1 flex flex-col gap-3">
                  <div className="text-xs text-[#9eb1bf]">
                    <span className="font-mono text-[#7fd6c2]">{tool.number}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{tool.area}</span>
                  </div>
                  <h3 className="font-display text-xl font-semibold text-[#e8eef2] leading-snug">
                    {tool.title}
                  </h3>
                  <p className="text-sm text-[#9eb1bf] leading-relaxed flex-1">
                    {tool.problemLine}
                  </p>
                  <div className="pt-2 flex items-center justify-between gap-2 border-t border-[#4a6172]/30">
                    <span className="text-xs text-[#9eb1bf] truncate">{tool.audience}</span>
                    {tool.kind === 'interactive' && tool.moduleId ? (
                      <button
                        type="button"
                        onClick={() => onLaunchModule(tool.moduleId!)}
                        className="px-3.5 py-2 text-xs font-semibold rounded-md bg-[#ffc65c] text-[#0e171f] hover:bg-[#ffd480] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Launch demo
                      </button>
                    ) : (
                      <a
                        href={tool.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold rounded-md bg-[#ffc65c] text-[#0e171f] hover:bg-[#ffd480] transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>Launch demo</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>

          {comingNext.length > 0 && (
            <div className="pt-2 text-xs text-[#9eb1bf]">
              Coming next: {comingNext.map((m) => m.title).join(' · ')}
            </div>
          )}
        </section>

        {/* Shared Synthetic Dataset Summary */}
        <section id="dataset" className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-6 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#e8eef2]">Shared synthetic dataset ({COMPANY_NAME})</h2>
            <span className="text-xs font-mono text-[#9eb1bf] tabular-nums">Fixed PRNG seed: {DATASET_SEED}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
            <div><div className="text-[#9eb1bf]">Tanks</div><div className="font-mono text-[#e8eef2] mt-0.5 tabular-nums">FV-01..06, BT-01..02</div></div>
            <div><div className="text-[#9eb1bf]">Products</div><div className="font-mono text-[#e8eef2] mt-0.5 tabular-nums">4 core SKUs</div></div>
            <div><div className="text-[#9eb1bf]">Batches</div><div className="font-mono text-[#e8eef2] mt-0.5 tabular-nums">90 days history</div></div>
            <div><div className="text-[#9eb1bf]">Events</div><div className="font-mono text-[#e8eef2] mt-0.5 tabular-nums">Downtime, Alarm, CIP</div></div>
            <div><div className="text-[#9eb1bf]">Materials</div><div className="font-mono text-[#e8eef2] mt-0.5 tabular-nums">5 BOM inputs</div></div>
            <div><div className="text-[#9eb1bf]">Customers</div><div className="font-mono text-[#e8eef2] mt-0.5 tabular-nums">200 accounts</div></div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#4a6172]/40 py-5">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9eb1bf]">
          <span>James G. Real · All data is synthetic.</span>
          <span>Vite + React + TypeScript · Ready for static Vercel deployment</span>
        </div>
      </footer>
    </div>
  );
}
