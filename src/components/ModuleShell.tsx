import { ReactNode } from 'react';
import { ArrowLeft, BookOpen, Layers, Play, RotateCcw } from 'lucide-react';
import { type PortfolioModuleEntry } from '../data/modules.ts';

export type ShellTab = 'overview' | 'demo' | 'how';

interface ModuleShellProps {
  meta: PortfolioModuleEntry;
  activeTab: ShellTab;
  onTabChange: (tab: ShellTab) => void;
  onBackToPortfolio: () => void;
  onReset: () => void;
  howItWorks: {
    logic: string[];
    assumptions: string[];
    limits: string[];
  };
  experienceNote?: string;
  simulatedBadge?: string;
  children: ReactNode;
}

export function ModuleShell({
  meta,
  activeTab,
  onTabChange,
  onBackToPortfolio,
  onReset,
  howItWorks,
  experienceNote,
  simulatedBadge,
  children,
}: ModuleShellProps) {
  return (
    <div className="min-h-screen bg-[#0e171f] text-[#e8eef2] flex flex-col">
      {/* Compact single-row top bar (no competing numbers) */}
      <header className="no-print border-b border-[#4a6172]/60 bg-[#0e171f]/95 backdrop-blur sticky top-0 z-30">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToPortfolio}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#9eb1bf] hover:text-[#ffc65c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Portfolio</span>
            </button>
            <span className="text-[#4a6172] shrink-0" aria-hidden="true">/</span>
            <span className="font-display font-semibold text-sm sm:text-base text-[#e8eef2] truncate">
              {meta.title}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {simulatedBadge && (
              <span className="hidden md:inline-block text-xs font-medium text-[#ffc65c] whitespace-nowrap">
                {simulatedBadge}
              </span>
            )}
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#e8eef2] bg-[#17232e] border border-[#4a6172] rounded-md hover:border-[#ffc65c] hover:text-[#ffc65c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset demo</span>
            </button>
          </div>
        </div>
      </header>

      {/* Secondary workspace tab strip */}
      <div className="no-print border-b border-[#4a6172]/40 bg-[#17232e]/50">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 py-2">
          <div role="tablist" aria-label="Case sections" className="flex flex-wrap items-center gap-1">
            <button
              role="tab"
              aria-selected={activeTab === 'demo'}
              type="button"
              onClick={() => onTabChange('demo')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'demo'
                  ? 'bg-[#ffc65c] text-[#0e171f]'
                  : 'text-[#9eb1bf] hover:text-[#e8eef2] hover:bg-[#1c2a37]'
              }`}
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Interactive demo</span>
            </button>
            <button
              role="tab"
              aria-selected={activeTab === 'overview'}
              type="button"
              onClick={() => onTabChange('overview')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-[#ffc65c] text-[#0e171f]'
                  : 'text-[#9eb1bf] hover:text-[#e8eef2] hover:bg-[#1c2a37]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Summary</span>
            </button>
            <button
              role="tab"
              aria-selected={activeTab === 'how'}
              type="button"
              onClick={() => onTabChange('how')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'how'
                  ? 'bg-[#ffc65c] text-[#0e171f]'
                  : 'text-[#9eb1bf] hover:text-[#e8eef2] hover:bg-[#1c2a37]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>How it works</span>
            </button>
          </div>

          <p className="text-xs text-[#9eb1bf]">All data is synthetic</p>
        </div>
      </div>

      {/* Main viewport */}
      <main className="flex-1 mx-auto w-full max-w-[1280px] px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'demo' && (
          <div className="space-y-5">
            {experienceNote && (
              <p className="no-print text-xs sm:text-sm text-[#9eb1bf] bg-[#17232e]/70 border border-[#4a6172]/40 rounded-md px-4 py-2.5 leading-relaxed">
                {experienceNote}
              </p>
            )}
            {children}
          </div>
        )}

        {activeTab === 'overview' && (
          <section className="max-w-3xl space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#7fd6c2]">
                {meta.area} · {meta.audience}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#e8eef2] [text-wrap:balance]">
                {meta.title}
              </h1>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-2">
                <h2 className="font-display text-sm font-semibold text-[#ffc65c]">Problem</h2>
                <p className="text-sm text-[#e8eef2] leading-relaxed">{meta.problemLine}</p>
              </div>
              <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-2">
                <h2 className="font-display text-sm font-semibold text-[#7fd6c2]">Approach</h2>
                <p className="text-sm text-[#e8eef2] leading-relaxed">{meta.approachLine}</p>
              </div>
              <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-2">
                <h2 className="font-display text-sm font-semibold text-[#e8eef2]">Outcome</h2>
                <p className="text-sm text-[#e8eef2] leading-relaxed">{meta.resultLine}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onTabChange('demo')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[#ffc65c] text-[#0e171f] hover:bg-[#ffd480] transition-colors cursor-pointer"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Open interactive demo</span>
            </button>
          </section>
        )}

        {activeTab === 'how' && (
          <section className="max-w-4xl space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-3">
                <h2 className="font-display text-lg font-semibold text-[#7fd6c2]">Logic</h2>
                <ul className="space-y-2.5 text-sm text-[#e8eef2] leading-relaxed list-disc pl-4">
                  {howItWorks.logic.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-3">
                <h2 className="font-display text-lg font-semibold text-[#ffc65c]">Assumptions</h2>
                <ul className="space-y-2.5 text-sm text-[#e8eef2] leading-relaxed list-disc pl-4">
                  {howItWorks.assumptions.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-3">
                <h2 className="font-display text-lg font-semibold text-[#e8eef2]">Limits</h2>
                <ul className="space-y-2.5 text-sm text-[#9eb1bf] leading-relaxed list-disc pl-4">
                  {howItWorks.limits.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="text-xs text-[#9eb1bf]">
              Technical details: runs strictly client-side in your browser with no login, database, or AI model. Deterministic synthetic dataset seed: 20261229.
            </p>
          </section>
        )}
      </main>

      <footer className="no-print border-t border-[#4a6172]/40 py-4">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9eb1bf]">
          <span>James Real · All data is synthetic.</span>
        </div>
      </footer>
    </div>
  );
}
