import { useMemo, useState } from 'react';
import { Copy, Check, RotateCw, Search } from 'lucide-react';
import { ModuleShell, type ShellTab } from '../../components/ModuleShell.tsx';
import { StatusLabel } from '../../components/StatusLabel.tsx';
import { PORTFOLIO_MODULES } from '../../data/modules.ts';
import { SHARED_DATASET } from '../../data/seed.ts';
import { evaluateApiRetry, type ApiMessageRecord, type FailureKind } from '../../lib/core.ts';

interface FailurePlaybook {
  label: string;
  cause: string;
  recommendation: string;
}

const PLAYBOOKS: Record<FailureKind, FailurePlaybook> = {
  expired_token: {
    label: 'Expired token',
    cause: 'The simulated OAuth bearer token expired before the warehouse API validated the request.',
    recommendation: 'Refresh the OAuth bearer token (does not rotate client secrets) and retry.',
  },
  missing_field: {
    label: 'Missing field',
    cause: 'Required field "shipToZip" was omitted from the order payload sent to the warehouse API.',
    recommendation: 'Populate the missing shipToZip value (97401) and resend.',
  },
  unknown_product_code: {
    label: 'Unknown product code',
    cause: 'Legacy SKU "IPA-OLD-12" does not exist in the simulated warehouse catalog.',
    recommendation: 'Map the legacy SKU to valid product code "FF-CI-120" (Canal IPA) and retry.',
  },
  rate_limit: {
    label: 'Rate limit (429)',
    cause: 'The warehouse API throttled requests after exceeding the simulated rate limit.',
    recommendation: 'Apply backoff delay (1500 ms) before retrying.',
  },
  timeout: {
    label: 'Gateway timeout',
    cause: 'The warehouse endpoint did not respond inside the 2000 ms client timeout.',
    recommendation: 'Increase client timeout to 10000 ms and retry with the existing Idempotency-Key.',
  },
  timeout_after_accept: {
    label: 'Timeout after acceptance',
    cause: 'Client timed out at 2000 ms, but the warehouse had already accepted the order behind the timeout.',
    recommendation: 'Reconcile by order reference before replaying so you confirm acceptance without creating a duplicate.',
  },
  duplicate_message: {
    label: 'Duplicate message',
    cause: 'The order system re-sent the same orderId without attaching an Idempotency-Key header.',
    recommendation: 'Attach the Idempotency-Key header so the warehouse deduplicates and preserves a single order.',
  },
  none: {
    label: 'Delivered',
    cause: 'Order synced cleanly with zero errors.',
    recommendation: 'No fix required. Replaying a delivered message returns the existing warehouse reference.',
  },
};

function buildVerifiedReply(msg: ApiMessageRecord): string {
  if (msg.status === 'Delivered') {
    if (msg.lastOutcomeKind === 'reconciled_existing' || msg.lastOutcomeKind === 'idempotent_replay') {
      return `Hi ${msg.accountName} team,\n\nWe checked order ${msg.orderId} against our warehouse records and confirmed it is already accepted as reference WH-${msg.orderId}. No duplicate order was created.\n\nBest,\nFoothill Support`;
    }
    return `Hi ${msg.accountName} team,\n\nConfirming order ${msg.orderId} synced to our warehouse and was accepted as reference WH-${msg.orderId}.\n\nBest,\nFoothill Support`;
  }

  // R2-04: On a timeout before verification, status is UNKNOWN — never deny or confirm receipt!
  if (msg.failureKind === 'timeout_after_accept' || msg.failureKind === 'timeout') {
    const retryNote =
      msg.lastOutcomeKind === 'retry_failed_no_fix' || msg.lastOutcomeKind === 'retry_failed_wrong_fix'
        ? ' We have not resent the order yet.'
        : '';
    return `Hi ${msg.accountName} team,\n\nWe didn’t receive a confirmation for ${msg.orderId}. We’re checking the warehouse record before retrying so the order isn’t duplicated.${retryNote}\n\nBest,\nFoothill Support`;
  }

  // Strictly truthful failure templates grounded in the actual failure state
  const failureReasonByKind: Record<FailureKind, string> = {
    expired_token: 'The warehouse rejected the authorization token.',
    missing_field: 'The order payload is missing the shipping postal code.',
    unknown_product_code: 'The SKU sent on the order is not recognized by the warehouse catalog.',
    rate_limit: 'The warehouse temporarily rate-limited incoming order sync requests.',
    timeout: '',
    timeout_after_accept: '',
    duplicate_message: 'A duplicate transmission lacked an idempotency key and was held to prevent a second order.',
    none: '',
  };

  const retryNote =
    msg.lastOutcomeKind === 'retry_failed_no_fix'
      ? ' A retry without changes returned the same error.'
      : msg.lastOutcomeKind === 'retry_failed_wrong_fix'
        ? ' Our last retry attempt did not resolve the error.'
        : '';

  return `Hi ${msg.accountName} team,\n\nOrder ${msg.orderId} hasn’t synced yet. ${failureReasonByKind[msg.failureKind]}${retryNote} We’re checking the issue before retrying and will confirm once the warehouse returns an order reference.\n\nBest,\nFoothill Support`;
}

const FIX_OPTIONS = [
  { id: '', label: 'No fix (retry as-is)' },
  { id: 'refresh_token', label: 'Refresh OAuth bearer token' },
  { id: 'add_ship_to_zip', label: 'Add missing shipToZip (97401)' },
  { id: 'map_valid_sku', label: 'Map SKU to valid code (FF-CI-120)' },
  { id: 'backoff_retry', label: 'Apply backoff retry (1500 ms)' },
  { id: 'increase_timeout_retry', label: 'Increase timeout (10000 ms)' },
  { id: 'reconcile_by_order_ref', label: 'Reconcile by order reference (before replay)' },
  { id: 'enforce_idempotency_key', label: 'Attach Idempotency-Key header' },
];

function createInitialMessages(): ApiMessageRecord[] {
  const c = SHARED_DATASET.customers;
  return [
    {
      id: 'MSG-9001',
      orderId: 'ORD-5101',
      accountName: c[0].accountName,
      timestamp: '2026-12-29 08:12:04',
      failureKind: 'expired_token',
      status: 'Failed',
      httpStatus: 401,
      attempts: 1,
      deliveredCount: 0,
      appliedFix: null,
      lastOutcomeKind: 'initial_failure',
      idempotencyKey: 'idem-ord-5101',
      requestHeaders: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer sim_tok_expired_20261228',
        'Idempotency-Key': 'idem-ord-5101',
      },
      requestBody: { orderId: 'ORD-5101', sku: 'FF-RL-120', qtyCases: 18, shipToZip: '97401' },
      responseBody: { error: 'token_expired', message: 'Bearer token expired 4h ago.' },
    },
    {
      id: 'MSG-9002',
      orderId: 'ORD-5102',
      accountName: c[1].accountName,
      timestamp: '2026-12-29 08:19:41',
      failureKind: 'missing_field',
      status: 'Failed',
      httpStatus: 422,
      attempts: 1,
      deliveredCount: 0,
      appliedFix: null,
      lastOutcomeKind: 'initial_failure',
      idempotencyKey: 'idem-ord-5102',
      requestHeaders: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer sim_tok_valid',
        'Idempotency-Key': 'idem-ord-5102',
      },
      requestBody: { orderId: 'ORD-5102', sku: 'FF-CI-120', qtyCases: 24 },
      responseBody: { error: 'validation_failed', missingFields: ['shipToZip'] },
    },
    {
      id: 'MSG-9003',
      orderId: 'ORD-5103',
      accountName: c[2].accountName,
      timestamp: '2026-12-29 08:31:15',
      failureKind: 'unknown_product_code',
      status: 'Failed',
      httpStatus: 400,
      attempts: 1,
      deliveredCount: 0,
      appliedFix: null,
      lastOutcomeKind: 'initial_failure',
      idempotencyKey: 'idem-ord-5103',
      requestHeaders: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer sim_tok_valid',
        'Idempotency-Key': 'idem-ord-5103',
      },
      requestBody: { orderId: 'ORD-5103', sku: 'IPA-OLD-12', qtyCases: 10, shipToZip: '97209' },
      responseBody: { error: 'unknown_sku', detail: 'SKU IPA-OLD-12 not found in warehouse catalog.' },
    },
    {
      id: 'MSG-9004',
      orderId: 'ORD-5104',
      accountName: c[3].accountName,
      timestamp: '2026-12-29 08:42:50',
      failureKind: 'rate_limit',
      status: 'Failed',
      httpStatus: 429,
      attempts: 1,
      deliveredCount: 0,
      appliedFix: null,
      lastOutcomeKind: 'initial_failure',
      idempotencyKey: 'idem-ord-5104',
      requestHeaders: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer sim_tok_valid',
        'Idempotency-Key': 'idem-ord-5104',
      },
      requestBody: { orderId: 'ORD-5104', sku: 'FF-GS-120', qtyCases: 14, shipToZip: '98104' },
      responseBody: { error: 'rate_limited', retryAfterMs: 1500 },
    },
    {
      id: 'MSG-9005',
      orderId: 'ORD-5105',
      accountName: c[4].accountName,
      timestamp: '2026-12-29 08:55:22',
      failureKind: 'timeout',
      status: 'Failed',
      httpStatus: 504,
      attempts: 1,
      deliveredCount: 0,
      appliedFix: null,
      lastOutcomeKind: 'initial_failure',
      idempotencyKey: 'idem-ord-5105',
      requestHeaders: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer sim_tok_valid',
        'Idempotency-Key': 'idem-ord-5105',
        'X-Timeout-Ms': '2000',
      },
      requestBody: { orderId: 'ORD-5105', sku: 'FF-OW-120', qtyCases: 32, shipToZip: '80202' },
      responseBody: { error: 'gateway_timeout', detail: 'Upstream exceeded 2000ms limit.' },
    },
    {
      id: 'MSG-9006',
      orderId: 'ORD-5106',
      accountName: c[5].accountName,
      timestamp: '2026-12-29 09:04:08',
      failureKind: 'duplicate_message',
      status: 'Failed',
      httpStatus: 409,
      attempts: 2,
      deliveredCount: 0,
      appliedFix: null,
      lastOutcomeKind: 'initial_failure',
      idempotencyKey: 'idem-ord-5106',
      requestHeaders: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer sim_tok_valid',
      },
      requestBody: { orderId: 'ORD-5106', sku: 'FF-RL-120', qtyCases: 20, shipToZip: '94107' },
      responseBody: { error: 'duplicate_conflict', detail: 'Missing Idempotency-Key on repeated orderId.' },
    },
    {
      id: 'MSG-9008',
      orderId: 'ORD-5108',
      accountName: c[7].accountName,
      timestamp: '2026-12-29 09:08:19',
      failureKind: 'timeout_after_accept',
      status: 'Failed',
      httpStatus: 504,
      attempts: 1,
      deliveredCount: 0,
      appliedFix: null,
      warehouseAcceptedBehindTimeout: true,
      lastOutcomeKind: 'initial_failure',
      idempotencyKey: 'idem-ord-5108',
      requestHeaders: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer sim_tok_valid',
        'Idempotency-Key': 'idem-ord-5108',
        'X-Timeout-Ms': '2000',
      },
      requestBody: { orderId: 'ORD-5108', sku: 'FF-RL-120', qtyCases: 12, shipToZip: '95630' },
      responseBody: {
        error: 'gateway_timeout',
        detail: 'No response inside 2000ms. Upstream status unknown — reconcile by order reference before replay.',
      },
    },
    {
      id: 'MSG-9007',
      orderId: 'ORD-5107',
      accountName: c[6].accountName,
      timestamp: '2026-12-29 09:11:30',
      failureKind: 'none',
      status: 'Delivered',
      httpStatus: 200,
      attempts: 1,
      deliveredCount: 1,
      appliedFix: null,
      lastOutcomeKind: 'delivered_initial',
      idempotencyKey: 'idem-ord-5107',
      requestHeaders: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer sim_tok_valid',
        'Idempotency-Key': 'idem-ord-5107',
      },
      requestBody: { orderId: 'ORD-5107', sku: 'FF-CI-120', qtyCases: 16, shipToZip: '97402' },
      responseBody: { status: 'newly_delivered', warehouseRef: 'WH-ORD-5107' },
    },
  ];
}

interface IntegrationModuleProps {
  onBackToPortfolio: () => void;
}

export function IntegrationModule({ onBackToPortfolio }: IntegrationModuleProps) {
  const meta = PORTFOLIO_MODULES.find((m) => m.id === 'integration')!;
  const [shellTab, setShellTab] = useState<ShellTab>('demo');
  const [messages, setMessages] = useState<ApiMessageRecord[]>(createInitialMessages);
  const [selectedId, setSelectedId] = useState<string>('MSG-9001');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Failed' | 'Delivered'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFix, setSelectedFix] = useState<string>('');
  const [lastOutcome, setLastOutcome] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedReply, setCopiedReply] = useState(false);

  const handleReset = () => {
    setMessages(createInitialMessages());
    setSelectedId('MSG-9001');
    setStatusFilter('ALL');
    setSearchQuery('');
    setSelectedFix('');
    setLastOutcome(null);
    setCopiedReply(false);
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return messages.filter((m) => {
      if (statusFilter !== 'ALL' && m.status !== statusFilter) return false;
      if (
        q &&
        !m.orderId.toLowerCase().includes(q) &&
        !m.accountName.toLowerCase().includes(q) &&
        !m.failureKind.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [messages, statusFilter, searchQuery]);

  const activeMsg = messages.find((m) => m.id === selectedId) ?? messages[0];
  const playbook = PLAYBOOKS[activeMsg.failureKind];
  const draftReply = buildVerifiedReply(activeMsg);

  const needsReconcileFirst =
    activeMsg.status === 'Failed' && activeMsg.failureKind === 'timeout_after_accept' && !activeMsg.reconciled;
  const replayBlockedUntilReconcile = needsReconcileFirst && selectedFix !== 'reconcile_by_order_ref';

  const handleRetry = () => {
    if (replayBlockedUntilReconcile) {
      setLastOutcome({
        ok: false,
        text: `Replay paused for ${activeMsg.orderId}: status is unknown after timeout. Choose "Reconcile by order reference" before retrying so you don’t duplicate an accepted order.`,
      });
      return;
    }
    const outcome = evaluateApiRetry(activeMsg, selectedFix || null);
    setMessages((prev) => prev.map((m) => (m.id === activeMsg.id ? outcome.updated : m)));
    setLastOutcome({ ok: outcome.succeeded, text: outcome.note });
  };

  const handleCopyReply = () => {
    navigator.clipboard?.writeText(draftReply).catch(() => {});
    setCopiedReply(true);
    setTimeout(() => setCopiedReply(false), 1800);
  };

  return (
    <ModuleShell
      meta={meta}
      activeTab={shellTab}
      onTabChange={setShellTab}
      onBackToPortfolio={onBackToPortfolio}
      onReset={handleReset}
      experienceNote="I worked with APIs and data feeds in marketing software. Here, a warehouse request times out. Can you confirm the order arrived before sending it again?"
      simulatedBadge="Simulated Order → Warehouse API"
      howItWorks={{
        logic: [
          'Customer reply drafts are generated strictly from the message’s last verified event — failed retries never claim a fix happened.',
          'Includes a Timeout After Acceptance case (ORD-5108) where reconciling by order reference proves the warehouse already accepted the order before replaying.',
          'Replaying any delivered order returns status "already_accepted" with the existing warehouse reference, keeping warehouse orders created = 1.',
        ],
        assumptions: [
          'All HTTP calls, OAuth tokens, and warehouse records exist purely in browser memory.',
          'Refreshing an expired bearer token is distinguished from rotating long-lived credentials.',
        ],
        limits: [
          'No real network requests, webhook retries, or customer emails are sent.',
        ],
      }}
    >
      {/* Filters */}
      <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-[#9eb1bf] absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search order, account, error..."
              className="pl-8 pr-3 py-1.5 rounded-md bg-[#0e171f] border border-[#4a6172] text-[#e8eef2] placeholder:text-[#9eb1bf]/70"
            />
          </div>
          <div className="flex items-center gap-1 bg-[#0e171f] p-1 rounded-md border border-[#4a6172]/50">
            {(['ALL', 'Failed', 'Delivered'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer transition-colors ${
                  statusFilter === st ? 'bg-[#ffc65c] text-[#0e171f]' : 'text-[#9eb1bf] hover:text-[#e8eef2]'
                }`}
              >
                {st === 'ALL' ? 'All' : st}
              </button>
            ))}
          </div>
        </div>
        <span className="text-xs text-[#9eb1bf] tabular-nums">
          Delivered: {messages.filter((m) => m.status === 'Delivered').length} / {messages.length} · Simulated queue
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Message Log */}
        <div className="lg:col-span-5 bg-[#17232e] border border-[#4a6172]/60 rounded-lg overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-[#4a6172]/40 text-xs font-medium text-[#9eb1bf]">
            Simulated Message Log ({filtered.length})
          </div>
          <div className="divide-y divide-[#4a6172]/30 max-h-[540px] overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#9eb1bf]">No messages match your filter.</div>
            ) : (
              filtered.map((msg) => (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(msg.id);
                    setSelectedFix('');
                    setLastOutcome(null);
                    setCopiedReply(false);
                  }}
                  className={`w-full text-left px-4 py-3 transition-colors cursor-pointer space-y-1 ${
                    msg.id === activeMsg.id ? 'bg-[#1c2a37]' : 'hover:bg-[#1c2a37]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#e8eef2] tabular-nums">
                      {msg.orderId} · HTTP {msg.httpStatus}
                    </span>
                    <StatusLabel tone={msg.status === 'Delivered' ? 'ok' : 'error'} label={msg.status} />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#9eb1bf]">
                    <span className="truncate">{msg.accountName}</span>
                    <span className="shrink-0">{PLAYBOOKS[msg.failureKind].label}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Inspector + Fix + Verified Customer Reply */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-mono text-[#9eb1bf]">
                  {activeMsg.idempotencyKey} · Attempts: {activeMsg.attempts} · Warehouse orders created: {activeMsg.deliveredCount}
                </p>
                <h2 className="font-display text-xl font-semibold text-[#e8eef2] mt-0.5">
                  {activeMsg.orderId} — {PLAYBOOKS[activeMsg.failureKind].label}
                </h2>
              </div>
              <StatusLabel
                tone={activeMsg.status === 'Delivered' ? 'ok' : 'error'}
                label={
                  activeMsg.status === 'Delivered'
                    ? activeMsg.lastOutcomeKind === 'reconciled_existing' || activeMsg.lastOutcomeKind === 'idempotent_replay'
                      ? 'Already accepted (1 record)'
                      : 'Delivered (1 record)'
                    : activeMsg.failureKind === 'timeout_after_accept' || activeMsg.failureKind === 'timeout'
                      ? `Status unknown (${activeMsg.httpStatus})`
                      : `Failed (${activeMsg.httpStatus})`
                }
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <h3 className="font-medium text-[#ffc65c]">Plain-English cause</h3>
                <p className="text-[#e8eef2] leading-relaxed">{playbook.cause}</p>
              </div>
              <div className="space-y-1">
                <h3 className="font-medium text-[#7fd6c2]">Recommended action</h3>
                <p className="text-[#e8eef2] leading-relaxed">{playbook.recommendation}</p>
              </div>
            </div>

            <div className="pt-3 border-t border-[#4a6172]/30 flex flex-wrap items-center gap-3">
              <select
                aria-label="Choose fix to apply before retry"
                value={selectedFix}
                onChange={(e) => setSelectedFix(e.target.value)}
                className="flex-1 min-w-[200px] px-3 py-2 rounded-md bg-[#0e171f] border border-[#4a6172] text-xs text-[#e8eef2]"
              >
                {FIX_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>{opt.label}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#ffc65c] text-[#0e171f] hover:bg-[#ffd480] cursor-pointer whitespace-nowrap"
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{needsReconcileFirst && selectedFix === 'reconcile_by_order_ref' ? 'Reconcile order ref' : needsReconcileFirst ? 'Replay paused (check first)' : 'Retry / Reconcile'}</span>
              </button>
            </div>

            {lastOutcome && (
              <div className="pt-1">
                <StatusLabel tone={lastOutcome.ok ? 'ok' : 'error'} label={lastOutcome.text} />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-4 space-y-2">
              <h3 className="font-display text-xs font-semibold text-[#e8eef2]">Request headers &amp; JSON</h3>
              <pre className="bg-[#0e171f] border border-[#4a6172]/40 rounded p-3 text-[11px] font-mono text-[#e8eef2] overflow-x-auto leading-relaxed">
                {JSON.stringify({ headers: activeMsg.requestHeaders, body: activeMsg.requestBody }, null, 2)}
              </pre>
            </div>
            <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-4 space-y-2">
              <h3 className="font-display text-xs font-semibold text-[#e8eef2]">Simulated response</h3>
              <pre className="bg-[#0e171f] border border-[#4a6172]/40 rounded p-3 text-[11px] font-mono text-[#7fd6c2] overflow-x-auto leading-relaxed">
                {JSON.stringify({ httpStatus: activeMsg.httpStatus, body: activeMsg.responseBody }, null, 2)}
              </pre>
            </div>
          </div>

          {/* Truthful Customer Reply Derived From Last Verified Event */}
          <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-xs font-semibold text-[#e8eef2]">Draft customer reply (generated from last verified state)</h3>
              </div>
              <button
                type="button"
                onClick={handleCopyReply}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-[#4a6172] text-[#e8eef2] hover:border-[#7fd6c2] cursor-pointer"
              >
                {copiedReply ? <Check className="h-3 w-3 text-[#7fd6c2]" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
                <span>{copiedReply ? 'Copied' : 'Copy draft'}</span>
              </button>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-xs text-[#e8eef2] bg-[#0e171f] border border-[#4a6172]/40 rounded p-3 leading-relaxed">
              {draftReply}
            </pre>
          </div>
        </div>
      </div>
    </ModuleShell>
  );
}
