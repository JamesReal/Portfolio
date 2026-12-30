import { useMemo, useState } from 'react';
import { ArrowRight, Mail, Send, ShieldCheck } from 'lucide-react';
import { ModuleShell, type ShellTab } from '../../components/ModuleShell.tsx';
import { StatusLabel } from '../../components/StatusLabel.tsx';
import { PORTFOLIO_MODULES } from '../../data/modules.ts';
import { SHARED_DATASET } from '../../data/seed.ts';
import { evaluateJourneyQaGate, filterSegmentAudience } from '../../lib/core.ts';

interface JourneyQaModuleProps {
  onBackToPortfolio: () => void;
}

export function JourneyQaModule({ onBackToPortfolio }: JourneyQaModuleProps) {
  const meta = PORTFOLIO_MODULES.find((m) => m.id === 'journey-qa')!;
  const [shellTab, setShellTab] = useState<ShellTab>('demo');

  const [region, setRegion] = useState<string>('ALL');
  const [segment, setSegment] = useState<string>('ALL');
  const [minOrders, setMinOrders] = useState<number>(1);
  const [maxDaysSinceOrder, setMaxDaysSinceOrder] = useState<number>(120);

  const [waitDays, setWaitDays] = useState<number>(3);
  const [conditionRule, setConditionRule] = useState<string>('No order in 30 days');

  const [firstNameFallback, setFirstNameFallback] = useState<string>('');
  const [ctaUrl, setCtaUrl] = useState<string>('https://foothill.example/broken-link');
  const [includeUnsubscribe, setIncludeUnsubscribe] = useState<boolean>(false);

  const [sentSnapshot, setSentSnapshot] = useState<{
    sentCount: number;
    suppressedCount: number;
    variantA: { sent: number; opens: number; clicks: number };
    variantB: { sent: number; opens: number; clicks: number };
    smallSample: boolean;
  } | null>(null);

  const invalidateSend = () => setSentSnapshot(null);

  const handleReset = () => {
    setRegion('ALL');
    setSegment('ALL');
    setMinOrders(1);
    setMaxDaysSinceOrder(120);
    setWaitDays(3);
    setConditionRule('No order in 30 days');
    setFirstNameFallback('');
    setCtaUrl('https://foothill.example/broken-link');
    setIncludeUnsubscribe(false);
    setSentSnapshot(null);
  };

  const audience = useMemo(
    () => filterSegmentAudience(SHARED_DATASET.customers, { region, segment, minOrders, maxDaysSinceOrder }),
    [region, segment, minOrders, maxDaysSinceOrder],
  );

  const qa = useMemo(
    () =>
      evaluateJourneyQaGate({
        sendableCount: audience.sendable.length,
        suppressedCount: audience.suppressedExcluded.length,
        missingFirstNameCount: audience.missingFirstName.length,
        firstNameFallback,
        ctaUrl,
        includeUnsubscribe,
      }),
    [audience, firstNameFallback, ctaUrl, includeUnsubscribe],
  );

  const sampleContact = audience.missingFirstName[0] ?? audience.sendable[0] ?? SHARED_DATASET.customers[0];
  const resolvedGreetingName = sampleContact.contactFirstName.trim() || firstNameFallback.trim() || '[MISSING]';

  const handleSimulatedSend = () => {
    if (!qa.canSend) return;
    const total = audience.sendable.length;
    const splitA = Math.ceil(total / 2);
    const splitB = total - splitA;
    setSentSnapshot({
      sentCount: total,
      suppressedCount: audience.suppressedExcluded.length,
      variantA: {
        sent: splitA,
        opens: Math.round(splitA * 0.34),
        clicks: Math.round(splitA * 0.08),
      },
      variantB: {
        sent: splitB,
        opens: Math.round(splitB * 0.41),
        clicks: Math.round(splitB * 0.11),
      },
      smallSample: qa.smallSampleFlag,
    });
  };

  return (
    <ModuleShell
      meta={meta}
      activeTab={shellTab}
      onTabChange={setShellTab}
      onBackToPortfolio={onBackToPortfolio}
      onReset={handleReset}
      experienceNote="I used SQL to select campaign audiences and checked personalization, exclusions and links before launch. Find the issues in this sample before sending it."
      simulatedBadge="Simulated campaign · No real email sent"
      howItWorks={{
        logic: [
          'Segment builder filters the 200 synthetic accounts and removes suppressed contacts before calculating sendable volume.',
          'QA gate blocks simulated sends until missing personalization fallbacks, valid https:// CTA URL, and unsubscribe footer all pass.',
          'Changing any segment or QA input clears prior simulated send results so stale counts never linger.',
        ],
        assumptions: [
          'Mock URL rules check https:// syntax and flag known test URLs (like "broken-link" or localhost) instead of issuing live HTTP requests.',
          'Open and click totals come from fixed sample rates split 50/50 across variants.',
        ],
        limits: [
          'No external SMTP or marketing API connections; zero real emails are ever sent.',
        ],
      }}
    >
      {/* Journey Flow Strip */}
      <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-[#e8eef2]">Journey Sequence (Simulated)</h2>
          <span className="text-xs text-[#9eb1bf]">Trigger → Wait → Condition → Message</span>
        </div>
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2 text-xs">
          <div className="flex-1 bg-[#0e171f] border border-[#4a6172]/50 rounded-md p-3">
            <div className="text-[#7fd6c2] font-semibold">1. Trigger</div>
            <div className="text-[#e8eef2] mt-0.5 tabular-nums">Segment enters ({audience.sendable.length} sendable)</div>
          </div>
          <ArrowRight className="h-4 w-4 text-[#9eb1bf] shrink-0 rotate-90 md:rotate-0 self-center" aria-hidden="true" />
          <div className="flex-1 bg-[#0e171f] border border-[#4a6172]/50 rounded-md p-3">
            <div className="text-[#ffc65c] font-semibold">2. Wait</div>
            <div className="flex items-center gap-2 mt-0.5">
              <input
                type="number"
                min={1}
                max={30}
                value={waitDays}
                onChange={(e) => { setWaitDays(Math.max(1, Number(e.target.value) || 1)); invalidateSend(); }}
                aria-label="Wait days"
                className="w-12 px-1.5 py-0.5 rounded bg-[#17232e] border border-[#4a6172] text-[#e8eef2] font-mono tabular-nums"
              />
              <span className="text-[#e8eef2]">days</span>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-[#9eb1bf] shrink-0 rotate-90 md:rotate-0 self-center" aria-hidden="true" />
          <div className="flex-1 bg-[#0e171f] border border-[#4a6172]/50 rounded-md p-3">
            <div className="text-[#7fd6c2] font-semibold">3. Condition</div>
            <select
              aria-label="Journey condition"
              value={conditionRule}
              onChange={(e) => { setConditionRule(e.target.value); invalidateSend(); }}
              className="mt-0.5 w-full bg-[#17232e] border border-[#4a6172] rounded px-1.5 py-0.5 text-[#e8eef2]"
            >
              <option>No order in 30 days</option>
              <option>Last order was Canal IPA</option>
              <option>Account has ≥ 3 orders</option>
            </select>
          </div>
          <ArrowRight className="h-4 w-4 text-[#9eb1bf] shrink-0 rotate-90 md:rotate-0 self-center" aria-hidden="true" />
          <div className="flex-1 bg-[#0e171f] border border-[#4a6172]/50 rounded-md p-3">
            <div className="text-[#ffc65c] font-semibold">4. Message (A/B)</div>
            <div className="text-[#e8eef2] mt-0.5">Seasonal reorder check-in</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Segment Builder */}
        <div className="lg:col-span-4 bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#e8eef2]">Segment Builder</h2>
          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="text-[#9eb1bf]">Region</span>
              <select
                value={region}
                onChange={(e) => { setRegion(e.target.value); invalidateSend(); }}
                className="w-full px-3 py-2 rounded-md bg-[#0e171f] border border-[#4a6172] text-[#e8eef2]"
              >
                <option value="ALL">All regions</option>
                <option value="North Valley">North Valley</option>
                <option value="West Coast">West Coast</option>
                <option value="Mountain">Mountain</option>
                <option value="Front Range">Front Range</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[#9eb1bf]">Segment</span>
              <select
                value={segment}
                onChange={(e) => { setSegment(e.target.value); invalidateSend(); }}
                className="w-full px-3 py-2 rounded-md bg-[#0e171f] border border-[#4a6172] text-[#e8eef2]"
              >
                <option value="ALL">All segments</option>
                <option value="Brewpub">Brewpub</option>
                <option value="Regional Distributor">Regional Distributor</option>
                <option value="Bottle Shop">Bottle Shop</option>
                <option value="Taproom Partner">Taproom Partner</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[#9eb1bf]">Min lifetime orders: <strong className="text-[#e8eef2] tabular-nums">{minOrders}</strong></span>
              <input
                type="range"
                min={1}
                max={12}
                value={minOrders}
                onChange={(e) => { setMinOrders(Number(e.target.value)); invalidateSend(); }}
                className="w-full accent-[#ffc65c]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[#9eb1bf]">Max days since last order: <strong className="text-[#e8eef2] tabular-nums">{maxDaysSinceOrder}d</strong></span>
              <input
                type="range"
                min={15}
                max={120}
                step={5}
                value={maxDaysSinceOrder}
                onChange={(e) => { setMaxDaysSinceOrder(Number(e.target.value)); invalidateSend(); }}
                className="w-full accent-[#7fd6c2]"
              />
            </label>
          </div>

          <dl className="pt-3 border-t border-[#4a6172]/30 divide-y divide-[#4a6172]/25 text-xs tabular-nums">
            <div className="py-2 flex justify-between"><dt className="text-[#9eb1bf]">Matched accounts</dt><dd className="font-mono text-[#e8eef2]">{audience.matched.length}</dd></div>
            <div className="py-2 flex justify-between"><dt className="text-[#9eb1bf]">Suppressed (always excluded)</dt><dd className="font-mono text-[#ffc65c]">{audience.suppressedExcluded.length}</dd></div>
            <div className="py-2 flex justify-between"><dt className="text-[#9eb1bf]">Missing first_name</dt><dd className="font-mono text-[#f08080]">{audience.missingFirstName.length}</dd></div>
            <div className="py-2 flex justify-between font-semibold"><dt className="text-[#7fd6c2]">Sendable audience</dt><dd className="font-mono text-[#7fd6c2]">{audience.sendable.length}</dd></div>
          </dl>
        </div>

        {/* Email Preview + Editable QA Inputs */}
        <div className="lg:col-span-4 bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-[#ffc65c]" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-[#e8eef2]">Email Preview &amp; Controls</h2>
          </div>

          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="text-[#9eb1bf]">Fallback for missing <span className="font-mono">first_name</span></span>
              <input
                type="text"
                value={firstNameFallback}
                onChange={(e) => { setFirstNameFallback(e.target.value); invalidateSend(); }}
                placeholder="e.g., Partner"
                className="w-full px-3 py-1.5 rounded-md bg-[#0e171f] border border-[#4a6172] text-[#e8eef2]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[#9eb1bf]">CTA link URL (mock validator)</span>
              <input
                type="text"
                value={ctaUrl}
                onChange={(e) => { setCtaUrl(e.target.value); invalidateSend(); }}
                className="w-full px-3 py-1.5 rounded-md bg-[#0e171f] border border-[#4a6172] text-[#e8eef2] font-mono"
              />
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeUnsubscribe}
                onChange={(e) => { setIncludeUnsubscribe(e.target.checked); invalidateSend(); }}
                className="accent-[#7fd6c2]"
              />
              <span className="text-[#e8eef2]">Include mandatory unsubscribe link</span>
            </label>
          </div>

          <div className="bg-[#0e171f] border border-[#4a6172]/50 rounded-md p-4 space-y-2.5 text-xs leading-relaxed">
            <div className="text-[#9eb1bf] border-b border-[#4a6172]/30 pb-2">
              Sample recipient: <span className="text-[#e8eef2]">{sampleContact.accountName}</span>
              {!sampleContact.contactFirstName.trim() && (
                <span className="block text-[10px] text-[#ffc65c] mt-0.5 font-mono">
                  Before fallback: &ldquo;Hi [MISSING],&rdquo; → After: &ldquo;Hi {firstNameFallback.trim() || '[MISSING]'},&rdquo;
                </span>
              )}
            </div>
            <p className="text-[#e8eef2]">
              Hi <span className={resolvedGreetingName === '[MISSING]' ? 'text-[#f08080] font-semibold' : 'text-[#7fd6c2] font-semibold'}>{resolvedGreetingName}</span>,
            </p>
            <p className="text-[#9eb1bf]">
              We just packaged a fresh run of <strong className="text-[#e8eef2]">{sampleContact.lastProduct}</strong>. Reserve your next allocation before Friday’s truck departs.
            </p>
            <div className="pt-1">
              <span className="inline-block px-3 py-1.5 rounded bg-[#ffc65c] text-[#0e171f] font-semibold">
                Schedule reorder
              </span>
              <div className="text-[10px] font-mono text-[#9eb1bf] mt-1 truncate">{ctaUrl}</div>
            </div>
            <div className="pt-2 border-t border-[#4a6172]/30 text-[10px] text-[#9eb1bf]">
              {includeUnsubscribe ? (
                <span>Foothill Fermentation Co. · Unsubscribe anytime</span>
              ) : (
                <span className="text-[#f08080]">Missing unsubscribe footer (blocking QA error)</span>
              )}
            </div>
          </div>
        </div>

        {/* QA Gate & Simulated Send */}
        <div className="lg:col-span-4 bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-4 flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#7fd6c2]" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-[#e8eef2]">QA Gate</h2>
            </div>
            <StatusLabel tone={qa.canSend ? 'ok' : 'error'} label={qa.canSend ? 'Cleared' : 'Blocked'} />
          </div>

          <ul className="space-y-3 text-xs flex-1">
            {qa.checks.map((c) => (
              <li key={c.id} className="pb-2.5 border-b border-[#4a6172]/25 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[#e8eef2]">{c.label}</span>
                  <StatusLabel
                    tone={c.passed ? 'ok' : c.blocking ? 'error' : 'warn'}
                    label={c.passed ? 'Pass' : c.blocking ? 'Blocking' : 'Warning'}
                  />
                </div>
                <p className="text-[#9eb1bf]">{c.detail}</p>
              </li>
            ))}
          </ul>

          <button
            type="button"
            disabled={!qa.canSend}
            onClick={handleSimulatedSend}
            className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-md transition-colors ${
              qa.canSend
                ? 'bg-[#ffc65c] text-[#0e171f] hover:bg-[#ffd480] cursor-pointer'
                : 'bg-[#0e171f] text-[#9eb1bf] border border-[#4a6172]/50 cursor-not-allowed'
            }`}
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{qa.canSend ? 'Send simulated campaign' : 'Fix blocking QA checks to send'}</span>
          </button>
        </div>
      </div>

      {/* Simulated Results & Illustrative A/B Comparison */}
      {sentSnapshot && (
        <section className="bg-[#17232e] border border-[#7fd6c2]/60 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#e8eef2]">
              Simulated A/B Results
            </h2>
            {sentSnapshot.smallSample ? (
              <StatusLabel tone="warn" label="Small sample (< 100 contacts) — directional only" />
            ) : (
              <StatusLabel tone="ok" label={`${sentSnapshot.sentCount} sends · ${sentSnapshot.suppressedCount} suppressed excluded`} />
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm tabular-nums">
            <div className="bg-[#0e171f] border border-[#4a6172]/50 rounded-md p-4 space-y-1">
              <div className="text-xs text-[#9eb1bf]">Variant A · Product spotlight</div>
              <div className="font-display text-xl text-[#e8eef2]">
                {sentSnapshot.variantA.sent} sent · {sentSnapshot.variantA.opens} opens · {sentSnapshot.variantA.clicks} clicks
              </div>
            </div>
            <div className="bg-[#0e171f] border border-[#4a6172]/50 rounded-md p-4 space-y-1">
              <div className="text-xs text-[#9eb1bf]">Variant B · Direct reorder CTA</div>
              <div className="font-display text-xl text-[#e8eef2]">
                {sentSnapshot.variantB.sent} sent · {sentSnapshot.variantB.opens} opens · {sentSnapshot.variantB.clicks} clicks
              </div>
            </div>
          </div>
          <p className="text-xs text-[#9eb1bf]">
            Why no winner? A difference of {Math.abs(sentSnapshot.variantB.clicks - sentSnapshot.variantA.clicks)} clicks across {sentSnapshot.sentCount} contacts is well within random variation — too small to pick a winner with confidence.
          </p>
        </section>
      )}
    </ModuleShell>
  );
}
