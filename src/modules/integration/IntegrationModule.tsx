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
  replyTemplate: (msg: ApiMessageRecord) => string;
}

const PLAYBOOKS: Record<FailureKind, FailurePlaybook> = {
  expired_token: {
    label: 'Expired token',
    cause: 'The simulated OAuth bearer token expired before the warehouse API validated the request.',
    recommendation: 'Refresh the API bearer token and retry the request.',
    replyTemplate: (m) =>
      `Hi ${m.accountName} team,\n\nWe saw a brief authorization issue preventing order ${m.orderId} from syncing to the warehouse. We rotated the integration token and are confirming delivery now—no action is needed on your side.\n\nBest,\nFoothill Support`,
  },
  missing_field: {
    label: 'Missing field',
    cause: 'Required field "shipToZip" was omitted from the order payload sent to the warehouse API.',
    recommendation: 'Populate the missing shipToZip value (e.g., 97401) and resend.',
    replyTemplate: (m) =>
      `Hi ${m.accountName} team,\n\nOrder ${m.orderId} paused before reaching our warehouse because the shipping postal code was missing. We have added the verified postal code and re-queued the order for fulfillment.\n\nBest,\nFoothill Support`,
  },
  unknown_product_code: {
    label: 'Unknown product code',
    cause: 'The legacy SKU "IPA-OLD-12" does not exist in the warehouse catalog.',
    recommendation: 'Map the legacy SKU to valid product code "FF-CI-120" (Canal IPA) and retry.',
    replyTemplate: (m) =>
      `Hi ${m.accountName} team,\n\nYour order ${m.orderId} referenced a retired SKU (IPA-OLD-12). We mapped it to the current Canal IPA SKU (FF-CI-120) so fulfillment stays on schedule. Please let us know if you need any changes.\n\nBest,\nFoothill Support`,
  },
  rate_limit: {
    label: 'Rate limit (429)',
    cause: 'The warehouse API received more than 20 requests/second and throttled this order.',
    recommendation: 'Apply exponential backoff delay (1500 ms) before retrying.',
    replyTemplate: (m) =>
      `Hi ${m.accountName} team,\n\nOrder ${m.orderId} hit a temporary rate limit during peak order sync. It is queued for an automatic retry with backoff and will confirm shortly.\n\nBest,\nFoothill Support`,
  },
  timeout: {
    label: 'Gateway timeout',
    cause: 'The warehouse endpoint did not reply within the 2000 ms client timeout.',
    recommendation: 'Increase client timeout to 10000 ms and retry with the existing Idempotency-Key.',
    replyTemplate: (m) =>
      `Hi ${m.accountName} team,\n\nOrder ${m.orderId} timed out waiting on the warehouse gateway. We increased the timeout window and retried safely using an idempotency key to prevent duplicates.\n\nBest,\nFoothill Support`,
  },
  duplicate_message: {
    label: 'Duplicate message',
    cause: 'The order system re-sent an order with the same orderId without attaching an Idempotency-Key header.',
    recommendation: 'Attach the Idempotency-Key header so the warehouse deduplicates and preserves a single order.',
    replyTemplate: (m) =>
      `Hi ${m.accountName} team,\n\nWe detected a duplicate transmission for order ${m.orderId}. Our idempotency check blocked a second warehouse order, so you will only receive and be billed for one shipment.\n\nBest,\nFoothill Support`,
  },
  none: {
    label: 'Delivered',
    cause: 'Order synced cleanly with zero errors.',
    recommendation: 'No fix required. Retrying a delivered message safely returns the existing warehouse reference.',
    replyTemplate: (m) =>
      `Hi ${m.accountName} team,\n\nConfirming order ${m.orderId} was accepted by our warehouse (ref WH-${m.orderId}).\n\nBest,\nFoothill Support`,
  },
};

const FIX_OPTIONS = [
  { id: '', label: 'No fix (retry as-is)' },
  { id: 'refresh_token', label: 'Refresh OAuth bearer token' },
  { id: 'add_ship_to_zip', label: 'Add missing shipToZip (97401)' },
  { id: 'map_valid_sku', label: 'Map SKU to valid code (FF-CI-120)' },
  { id: 'backoff_retry', label: 'Apply backoff retry (1500 ms)' },
  { id: 'increase_timeout_retry', label: 'Increase timeout (10000 ms)' },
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
      idempotencyKey: 'idem-ord-5106',
      requestHeaders: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer sim_tok_valid',
      },
      requestBody: { orderId: 'ORD-5106', sku: 'FF-RL-120', qtyCases: 20, shipToZip: '94107' },
      responseBody: { error: 'duplicate_conflict', detail: 'Missing Idempotency-Key on repeated orderId.' },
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
      idempotencyKey: 'idem-ord-5107',
      requestHeaders: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer sim_tok_valid',
        'Idempotency-Key': 'idem-ord-5107',
      },
      requestBody: { orderId: 'ORD-5107', sku: 'FF-CI-120', qtyCases: 16, shipToZip: '97402' },
      responseBody: { status: 'accepted', warehouseRef: 'WH-ORD-5107' },
    },
  ];
}

interface IntegrationModuleProps {
  onBackToPortfolio: () => void;
}

export function IntegrationModule({ onBackToPortfolio }: IntegrationModuleProps) {
  const meta = PORTFOLIO_MODULES.find((m) => m.id === 'integration')!;
  const [shellTab, setShellTab] = useState<ShellTab>('overview');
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
  const draftReply = playbook.replyTemplate(activeMsg);

  const handleRetry = () => {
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
      simulatedBadge="Simulated Order → Warehouse API"
      howItWorks={{
        logic: [
          'Every message flows through `evaluateApiRetry`, which maps each failure mode to a single required remediation.',
          'Retrying without a fix (or with the wrong fix) increments attempts and keeps the message in Failed status.',
          'Delivered orders always check `deliveredCount >= 1` and return an idempotent replay response — guaranteeing a second warehouse order is never created.',
        ],
        assumptions: [
          'All API requests, headers, responses, and OAuth tokens are simulated in browser memory.',
          'Warehouse SKU catalog uses the shared Foothill product IDs (e.g., FF-CI-120 for Canal IPA).',
        ],
        limits: [
          'Draft customer replies use deterministic templates rather than live ticketing or email systems.',
          'No real network calls or webhook retries are issued.',
        ],
      }}
    >
      {/* Pipeline banner + Filters */}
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
                    <StatusLabel
                      tone={msg.status === 'Delivered' ? 'ok' : 'error'}
                      label={msg.status}
                    />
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

        {/* Inspector + Fix + Customer Reply */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-mono text-[#9eb1bf]">
                  {activeMsg.id} · Attempts: {activeMsg.attempts} · Warehouse orders created: {activeMsg.deliveredCount}
                </p>
                <h2 className="font-display text-xl font-semibold text-[#e8eef2] mt-0.5">
                  {activeMsg.orderId} — {PLAYBOOKS[activeMsg.failureKind].label}
                </h2>
              </div>
              <StatusLabel
                tone={activeMsg.status === 'Delivered' ? 'ok' : 'error'}
                label={activeMsg.status === 'Delivered' ? 'Delivered (1 order)' : `Failed (${activeMsg.httpStatus})`}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <h3 className="font-medium text-[#ffc65c]">Plain-English cause</h3>
                <p className="text-[#e8eef2] leading-relaxed">{playbook.cause}</p>
              </div>
              <div className="space-y-1">
                <h3 className="font-medium text-[#7fd6c2]">Recommended fix</h3>
                <p className="text-[#e8eef2] leading-relaxed">{playbook.recommendation}</p>
              </div>
            </div>

            {/* Fix selector + Retry */}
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
                <span>Retry message</span>
              </button>
            </div>

            {lastOutcome && (
              <div className="pt-1">
                <StatusLabel tone={lastOutcome.ok ? 'ok' : 'error'} label={lastOutcome.text} />
              </div>
            )}
          </div>

          {/* Request & Response Viewer */}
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

          {/* Draft Customer Reply */}
          <div className="bg-[#17232e] border border-[#4a6172]/60 rounded-lg p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xs font-semibold text-[#e8eef2]">Draft customer reply (template)</h3>
              <button
                type="button"
                onClick={handleCopyReply}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-[#4a6172] text-[#e8eef2] hover:border-[#7fd6c2] cursor-pointer"
              >
                {copiedReply ? <Check className="h-3 w-3 text-[#7fd6c2]" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
                <span>{copiedReply ? 'Copied' : 'Copy draft'}</span>
              </button>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-xs text-[#9eb1bf] bg-[#0e171f] border border-[#4a6172]/40 rounded p-3 leading-relaxed">
              {draftReply}
            </pre>
          </div>
        </div>
      </div>
    </ModuleShell>
  );
}
