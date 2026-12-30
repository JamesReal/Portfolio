import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import {
  FEATURED_TOOL_IDS,
  PORTFOLIO_AREAS,
  UNIFIED_PORTFOLIO_TOOLS,
  type ModuleId,
  type PortfolioArea,
  type PortfolioToolEntry,
} from '../data/modules.ts';
import { ModulePreviewSvg } from './ModulePreviewSvg.tsx';

interface PortfolioHubProps {
  selectedArea: 'ALL' | PortfolioArea;
  onSelectArea: (area: 'ALL' | PortfolioArea) => void;
  onLaunchModule: (id: Exclude<ModuleId, 'portfolio'>) => void;
}

function ToolCard({
  tool,
  onLaunchModule,
}: {
  tool: PortfolioToolEntry;
  onLaunchModule: (id: Exclude<ModuleId, 'portfolio'>) => void;
}) {
  const linkClassName =
    "min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#ffc65c] text-[#0e171f] group-hover:bg-[#ffd480] transition-colors whitespace-nowrap shrink-0 after:content-[''] after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-[#ffc65c]";

  return (
    <article className="relative group bg-[#17232e] border border-[#4a6172]/60 rounded-lg overflow-hidden flex flex-col hover:border-[#7fd6c2] transition-colors">
      {/* Title and question lead BEFORE the evidence graphic (JR-19) */}
      <div className="p-5 pb-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9eb1bf]">
          <span>{tool.area}</span>
          <span className="font-mono text-[#7fd6c2]">{tool.hostLabel}</span>
        </div>
        <h3 className="font-display text-lg font-semibold text-[#e8eef2] leading-snug group-hover:text-[#ffc65c] transition-colors">
          {tool.title}
        </h3>
        <p className="text-sm text-[#e8eef2]/90 leading-relaxed">{tool.question}</p>
      </div>

      <ModulePreviewSvg id={tool.id} alt={tool.previewAlt} />

      <div className="p-5 pt-3 flex-1 flex flex-col gap-3">
        <p className="text-xs text-[#9eb1bf] leading-relaxed flex-1">{tool.description}</p>
        {tool.workplaceNote && (
          <p className="text-[11px] text-[#9eb1bf]/90 leading-relaxed border-t border-[#4a6172]/30 pt-2">
            {tool.workplaceNote}
          </p>
        )}
        <div className="pt-2 flex items-center justify-end border-t border-[#4a6172]/30">
          {tool.kind === 'interactive' && tool.moduleId ? (
            <a
              href={`#/${tool.moduleId}`}
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                  e.preventDefault();
                  onLaunchModule(tool.moduleId!);
                }
              }}
              aria-label={`${tool.ctaLabel}: ${tool.title}`}
              className={linkClassName}
            >
              {tool.ctaLabel}
            </a>
          ) : (
            <a
              href={tool.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${tool.ctaLabel}: ${tool.title} (opens in new tab)`}
              className={linkClassName}
            >
              <span>{tool.ctaLabel}</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

export function PortfolioHub({
  selectedArea,
  onSelectArea,
  onLaunchModule,
}: PortfolioHubProps) {
  const [showAllTwelve, setShowAllTwelve] = useState(false);

  const featuredTools = FEATURED_TOOL_IDS.map((id) =>
    UNIFIED_PORTFOLIO_TOOLS.find((t) => t.id === id)!,
  ).filter(Boolean);

  const featuredSet = new Set(FEATURED_TOOL_IDS);

  const visibleTools =
    selectedArea === 'ALL'
      ? showAllTwelve
        ? UNIFIED_PORTFOLIO_TOOLS
        : UNIFIED_PORTFOLIO_TOOLS.filter((tool) => !featuredSet.has(tool.id))
      : UNIFIED_PORTFOLIO_TOOLS.filter((tool) => tool.area === selectedArea);

  return (
    <div className="min-h-screen bg-[#0e171f] text-[#e8eef2] flex flex-col">
      {/* Compact single-row header */}
      <header className="border-b border-[#4a6172]/60 bg-[#0e171f]/95 sticky top-0 z-20 backdrop-blur">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <a href="#top" className="font-display text-base sm:text-lg font-bold tracking-tight text-[#e8eef2] whitespace-nowrap shrink-0">
            James Real
          </a>
          <nav aria-label="Primary" className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm text-[#9eb1bf]">
            <a href="#featured" className="hover:text-[#e8eef2] transition-colors whitespace-nowrap shrink-0">Featured</a>
            <a href="#all-work" className="hover:text-[#e8eef2] transition-colors whitespace-nowrap shrink-0">More work</a>
          </nav>
        </div>
      </header>

      <main id="top" className="flex-1 mx-auto w-full max-w-[1280px] px-4 sm:px-6 py-10 sm:py-12 space-y-14">
        {/* Hero grounded in real credentials & measured outcome (JR-08) */}
        <section className="max-w-3xl space-y-5">
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.08] text-[#e8eef2] [text-wrap:balance]">
            I engineer practical solutions to keep operations running smoothly.
          </h1>
          <p className="text-base sm:text-lg text-[#9eb1bf] leading-relaxed">
            I’m James Real, a mechanical engineer who managed large-scale production at my former brewery. Here are some things I can do with your company.
          </p>
        </section>

        {/* Featured 3 Cases (JR-09) */}
        <section id="featured" className="space-y-5">
          <div className="border-b border-[#4a6172]/40 pb-3">
            <h2 className="font-display text-2xl font-semibold text-[#e8eef2]">Start with three cases</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {featuredTools.map((tool) => (
              <ToolCard key={`feat-${tool.id}`} tool={tool} onLaunchModule={onLaunchModule} />
            ))}
          </div>
        </section>

        {/* Lower gallery: defaults to remaining 9 projects to avoid repeating featured trio (R2-11) */}
        <section id="all-work" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#4a6172]/40 pb-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#e8eef2]">
                {selectedArea === 'ALL' && !showAllTwelve ? 'More projects' : 'All work'}
              </h2>
              <p className="text-xs text-[#9eb1bf] mt-1" aria-live="polite">
                {selectedArea === 'ALL' && !showAllTwelve
                  ? `Showing ${visibleTools.length} additional projects (3 featured above · 12 total)`
                  : `Showing ${visibleTools.length} of ${UNIFIED_PORTFOLIO_TOOLS.length} projects`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter projects by domain">
              <button
                type="button"
                aria-pressed={selectedArea === 'ALL' && !showAllTwelve}
                onClick={() => {
                  onSelectArea('ALL');
                  setShowAllTwelve(false);
                }}
                className={`min-h-[40px] sm:min-h-[44px] px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                  selectedArea === 'ALL' && !showAllTwelve
                    ? 'bg-[#ffc65c] text-[#0e171f] border-[#ffc65c]'
                    : 'bg-[#17232e] text-[#9eb1bf] border-[#4a6172]/60 hover:text-[#e8eef2] hover:border-[#7fd6c2]'
                }`}
              >
                Other 9
              </button>
              <button
                type="button"
                aria-pressed={selectedArea === 'ALL' && showAllTwelve}
                onClick={() => {
                  onSelectArea('ALL');
                  setShowAllTwelve(true);
                }}
                className={`min-h-[40px] sm:min-h-[44px] px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                  selectedArea === 'ALL' && showAllTwelve
                    ? 'bg-[#ffc65c] text-[#0e171f] border-[#ffc65c]'
                    : 'bg-[#17232e] text-[#9eb1bf] border-[#4a6172]/60 hover:text-[#e8eef2] hover:border-[#7fd6c2]'
                }`}
              >
                All 12
              </button>
              {PORTFOLIO_AREAS.map((area) => (
                <button
                  key={area}
                  type="button"
                  aria-pressed={selectedArea === area}
                  onClick={() => onSelectArea(area)}
                  className={`min-h-[40px] sm:min-h-[44px] px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                    selectedArea === area
                      ? 'bg-[#ffc65c] text-[#0e171f] border-[#ffc65c]'
                      : 'bg-[#17232e] text-[#9eb1bf] border-[#4a6172]/60 hover:text-[#e8eef2] hover:border-[#7fd6c2]'
                  }`}
                >
                  {area}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleTools.map((tool) => (
              <ToolCard key={tool.id} tool={tool} onLaunchModule={onLaunchModule} />
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#4a6172]/40 py-5">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9eb1bf]">
          <span>James Real · All data is synthetic.</span>
        </div>
      </footer>
    </div>
  );
}
