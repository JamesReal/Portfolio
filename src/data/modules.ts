export type ModuleId =
  | 'portfolio'
  | 'case-file'
  | 'go-live'
  | 'integration'
  | 'ops-kpi'
  | 'planner'
  | 'journey-qa'
  | 'cellar-controls';

export type PortfolioArea =
  | 'Process & controls'
  | 'Planning & analytics'
  | 'Troubleshooting'
  | 'Delivery & automation';

export interface PortfolioModuleEntry {
  id: Exclude<ModuleId, 'portfolio'>;
  slug: string;
  title: string;
  area: PortfolioArea;
  audience: string;
  problemLine: string;
  approachLine: string;
  resultLine: string;
  live: boolean;
  previewAlt: string;
}

export interface LegacyStreamlitLink {
  id: string;
  title: string;
  area: PortfolioArea;
  question: string;
  description: string;
  workplaceNote?: string;
  url: string;
  previewAlt: string;
}

export interface PortfolioToolEntry {
  id: string;
  title: string;
  area: PortfolioArea;
  question: string;
  description: string;
  workplaceNote?: string;
  hostLabel: 'Interactive case' | 'External Streamlit app';
  kind: 'interactive' | 'streamlit';
  moduleId?: Exclude<ModuleId, 'portfolio'>;
  externalUrl?: string;
  ctaLabel: string;
  previewAlt: string;
  featured?: boolean;
}

export const PORTFOLIO_AREAS: PortfolioArea[] = [
  'Process & controls',
  'Planning & analytics',
  'Troubleshooting',
  'Delivery & automation',
];

export const PORTFOLIO_MODULES: PortfolioModuleEntry[] = [
  {
    id: 'case-file',
    slug: 'case-file',
    title: 'Why a half-full tank wouldn’t cool',
    area: 'Troubleshooting',
    audience: 'Support, Controls, Operations',
    problemLine: 'Both screens agreed. Which valve actually moved?',
    approachLine: 'Trace the command from screen to pneumatic lines, compare 50% vs 95% fill trends, and rule hypotheses in or out.',
    resultLine: 'Distinguishes a software command from physical valve movement.',
    live: true,
    previewAlt: '50 percent filled tank diagram comparing HMI and PLC lower valve command against observed upper jacket movement.',
  },
  {
    id: 'go-live',
    slug: 'go-live',
    title: 'Customer Go-Live Kit',
    area: 'Delivery & automation',
    audience: 'Implementation, QA, Training',
    problemLine: 'Messy spreadsheets create duplicate rows, mixed units, and premature go-live approvals.',
    approachLine: 'Browser-only CSV validation separates data readiness from launch checklist sign-off.',
    resultLine: 'Blocks clean export while errors exist, offers an issues CSV, and reconciles every row change.',
    live: true,
    previewAlt: 'CSV validation table showing blocking errors locked from export and row reconciliation before launch sign-off.',
  },
  {
    id: 'integration',
    slug: 'integration',
    title: 'Integration Debugger',
    area: 'Troubleshooting',
    audience: 'Technical Support, Solutions',
    problemLine: 'Failed order-to-warehouse API calls risk lost orders or accidental duplicates on retry.',
    approachLine: 'Inspect JSON payloads across seven failure modes including timeout after acceptance.',
    resultLine: 'Generates truthful replies strictly from verified state and keeps retries idempotent.',
    live: true,
    previewAlt: 'Simulated API message flow showing request and response JSON with reconciliation before replay.',
  },
  {
    id: 'ops-kpi',
    slug: 'ops-kpi',
    title: 'Audit the numbers behind a KPI',
    area: 'Planning & analytics',
    audience: 'Analyst, Operations',
    problemLine: 'Joining one-to-many downtime logs before summing batch totals quietly inflates KPIs.',
    approachLine: 'Pre-aggregate events per batch in CTEs, sort weeks numerically, and reconcile totals to rows.',
    resultLine: 'Matches headline yield, attainment, downtime Pareto, and illustrative SQL line-for-line.',
    live: true,
    previewAlt: 'Downtime Pareto bars with cumulative percentage line paired with pre-aggregated CTE SQL logic.',
  },
  {
    id: 'planner',
    slug: 'planner',
    title: 'Demand-to-Production Planner',
    area: 'Planning & analytics',
    audience: 'Supply Chain, Planning',
    problemLine: 'Fixed fermenter capacity and ingredient lead times collide when demand or receipts shift.',
    approachLine: 'Separate tank capacity plans from material risks with mandatory 1-day CIP gaps.',
    resultLine: 'Flags first affected batch, receipt dates, and expedite or deferral recovery actions.',
    live: true,
    previewAlt: 'Two fermenter bookings separated by a mandatory cleaning gap with material receipt risk markers.',
  },
  {
    id: 'journey-qa',
    slug: 'journey-qa',
    title: 'Would you send this campaign?',
    area: 'Delivery & automation',
    audience: 'Lifecycle, Marketing Ops',
    problemLine: 'Find missing personalization fallbacks, broken links, and suppressed accounts before launch.',
    approachLine: 'Filter 200 sample accounts, preview a missing-name fallback before and after, and clear blocking checks.',
    resultLine: 'Holds the send until every check passes and clears stale results on any edit.',
    live: true,
    previewAlt: 'Automated journey flow passing through a blocking QA gate with suppressed contacts removed.',
  },
  {
    id: 'cellar-controls',
    slug: 'cellar-controls',
    title: 'Tank Cellar Controls Demo',
    area: 'Process & controls',
    audience: 'Controls, Operations',
    problemLine: 'A sensor fails mid-batch. Compare what the controller requests with what the valve does.',
    approachLine: 'Test state interlocks, acknowledge an alarm separately from clearing it, and inspect last known vs live feedback.',
    resultLine: 'Blocks Fill during Clean, closes cooling valves on sensor loss, and retains returned-to-normal history.',
    live: true,
    previewAlt: 'Three simulated fermenters showing controller requests, live feedback, and interlock status.',
  },
];

export const EXISTING_STREAMLIT_APPS: LegacyStreamlitLink[] = [
  {
    id: 'streamlit-1',
    title: 'Which tank needs a full clean?',
    area: 'Process & controls',
    question: 'Which tank should receive the next batch?',
    description:
      'In this example, changing the pairings cuts six hours of cleaning (18 vs 24 hrs) and 29 hours of combined batch waiting (40 vs 69 hrs) compared with first-come, first-served.',
    url: 'https://cipoptimizerpy-mz2u86horpql9znpscawvf.streamlit.app/',
    previewAlt: 'Two tank-to-brite assignments comparing a short acid clean against a full clean, saving 6 cleaning hours and 29 waiting hours in the demo run.',
  },
  {
    id: 'streamlit-2',
    title: 'Daily tank scheduling',
    area: 'Planning & analytics',
    question: 'How do tank availability and order priority shape a three-week schedule?',
    description:
      'I built a daily tank planner in Excel using exports from NetSuite. This web demo shows how tank availability and order priority affect a three-week schedule.',
    url: 'https://manufacturingportfolio-sop6gpqxjuapqms5fntep4.streamlit.app/',
    previewAlt: 'Three-week fermenter schedule chart showing batches prioritized across available tanks.',
  },
  {
    id: 'streamlit-3',
    title: 'Find the shift losing output',
    area: 'Planning & analytics',
    question: 'Where did output fall?',
    description:
      'Compare shifts and lost hours by line, then check whether product mix, downtime, or individual orders explain the difference. (Synthetic dataset.)',
    url: 'https://omaqwnth9qvnkmrsct5qyi.streamlit.app/',
    previewAlt: 'Multi-metric line and shift comparison chart highlighting cycle-time differences.',
  },
  {
    id: 'streamlit-4',
    title: 'Continuous improvement project workspace',
    area: 'Delivery & automation',
    question: 'How do you know a process change worked?',
    description:
      'When commissioning a centrifuge, I checked performance and trained operators on supervised runs. This fictional project shows how a team can verify a process change from root cause through sign-off.',
    url: 'https://lbf8gpmhjivkrrcpcuukgp.streamlit.app/',
    previewAlt: 'Improvement phase bars tracking issue, root cause, trial test, and verification sign-off.',
  },
  {
    id: 'streamlit-5',
    title: 'Pilot-to-production recipe calculator',
    area: 'Process & controls',
    question: 'Double the batch. Do you double the hops?',
    description:
      'Compare a straight volume increase with a recipe adjusted for bitterness, adjust brewhouse efficiency, and inspect the scaled brew sheet.',
    url: 'https://breweryscaleuppy-aomdvk8qrcceabwbehiupa.streamlit.app/',
    previewAlt: 'Pilot versus production recipe comparison bars showing scaled malt, water, and hop quantities.',
  },
];

export const FEATURED_TOOL_IDS = ['case-file', 'streamlit-2', 'streamlit-1'];

export const UNIFIED_PORTFOLIO_TOOLS: PortfolioToolEntry[] = [
  // Featured investigation + two real workplace decisions first (JR-09)
  ...PORTFOLIO_MODULES.filter((m) => m.id === 'case-file').map((m) => ({
    id: m.id,
    title: m.title,
    area: m.area,
    question: 'Both screens agreed. Which valve actually moved?',
    description: 'Trace a cooling command past the cabinet and compare 50% against 95% fill trends.',
    hostLabel: 'Interactive case' as const,
    kind: 'interactive' as const,
    moduleId: m.id,
    ctaLabel: 'Open investigation',
    previewAlt: m.previewAlt,
    featured: true,
  })),
  ...EXISTING_STREAMLIT_APPS.filter((a) => a.id === 'streamlit-2' || a.id === 'streamlit-1')
    .sort((a, b) => (a.id === 'streamlit-2' ? -1 : 1))
    .map((app) => ({
      id: app.id,
      title: app.title,
      area: app.area,
      question: app.question,
      description: app.description,
      workplaceNote: app.workplaceNote,
      hostLabel: 'External Streamlit app' as const,
      kind: 'streamlit' as const,
      externalUrl: app.url,
      ctaLabel: 'Open Streamlit app',
      previewAlt: app.previewAlt,
      featured: true,
    })),
  // Remaining interactive cases
  ...PORTFOLIO_MODULES.filter((m) => m.live && m.id !== 'case-file').map((m) => ({
    id: m.id,
    title: m.title,
    area: m.area,
    question: m.problemLine,
    description: m.approachLine,
    hostLabel: 'Interactive case' as const,
    kind: 'interactive' as const,
    moduleId: m.id,
    ctaLabel: 'Open demo',
    previewAlt: m.previewAlt,
  })),
  // Remaining Streamlit apps
  ...EXISTING_STREAMLIT_APPS.filter((a) => a.id !== 'streamlit-1' && a.id !== 'streamlit-2').map((app) => ({
    id: app.id,
    title: app.title,
    area: app.area,
    question: app.question,
    description: app.description,
    workplaceNote: app.workplaceNote,
    hostLabel: 'External Streamlit app' as const,
    kind: 'streamlit' as const,
    externalUrl: app.url,
    ctaLabel: 'Open Streamlit app',
    previewAlt: app.previewAlt,
  })),
];
