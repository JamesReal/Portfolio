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
    problemLine: 'HMI and PLC both showed the lower cooling valve open, yet partial batches stayed warm.',
    approachLine: 'Trace commands past the cabinet, compare 50% vs 95% fill trends, and rule hypotheses in or out.',
    resultLine: 'Identifies reversed pneumatic air lines after an update removed prior compensation.',
    live: true,
    previewAlt: 'Comparison graphic showing commanded lower cooling valve open versus observed upper jacket response on a 50 percent filled tank.',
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
    title: 'Automated Journey with QA Gate',
    area: 'Delivery & automation',
    audience: 'Lifecycle, Marketing Ops',
    problemLine: 'Unchecked campaigns risk missing fallbacks, broken URLs, or emailing suppressed accounts.',
    approachLine: 'Build a segment from 200 synthetic accounts, preview fallbacks, and enforce blocking checks.',
    resultLine: 'Disables send until checks pass, excludes suppressions, and flags small illustrative samples.',
    live: true,
    previewAlt: 'Automated journey flow passing through a blocking QA gate with suppressed contacts removed.',
  },
  {
    id: 'cellar-controls',
    slug: 'cellar-controls',
    title: 'Tank Cellar Controls Demo',
    area: 'Process & controls',
    audience: 'Controls, Operations',
    problemLine: 'Unsafe state transitions or failed sensors can disrupt cooling or tank cleaning.',
    approachLine: 'Model interlocks, requested vs observed valve states, and separated alarm lifecycles.',
    resultLine: 'Blocks Fill during Clean, fails cooling valves closed on sensor loss, and tracks alarm history.',
    live: true,
    previewAlt: 'Three simulated fermenters showing requested versus observed valve positions and interlock status.',
  },
];

export const EXISTING_STREAMLIT_APPS: LegacyStreamlitLink[] = [
  {
    id: 'streamlit-1',
    title: 'Which tank needs a full clean?',
    area: 'Process & controls',
    question: 'Which ready batch pairs with which brite tank to minimize cleaning and waiting time?',
    description:
      'Matches ready fermenters to brite tanks and compares cleaning hours and waiting hours against first-come, first-served (demo run: 18 vs 24 cleaning hrs; 40 vs 69 waiting hrs).',
    workplaceNote:
      'Workplace note: tracking cycle counts, duration, and inventory supported a reported ~20% lower chemical use estimate (distinct from demo hours; energy/chemical metering limits apply).',
    url: 'https://cipoptimizerpy-mz2u86horpql9znpscawvf.streamlit.app/',
    previewAlt: 'Two tank-to-brite assignments comparing a short acid clean against a full caustic and acid clean.',
  },
  {
    id: 'streamlit-2',
    title: 'How I built a daily tank schedule',
    area: 'Planning & analytics',
    question: 'How do you pick the best open fermenter using hard exclusions and ranked options?',
    description:
      'Web reconstruction of the Excel/VBA decision aid I built from a NetSuite CSV export. Ranks available tanks while leaving the final call to the planner.',
    workplaceNote:
      'No live ERP sync or autonomous scheduling; traces readiness, cooling geometry, changeover, and availability.',
    url: 'https://manufacturingportfolio-sop6gpqxjuapqms5fntep4.streamlit.app/',
    previewAlt: 'Ranked tank scheduling chart comparing candidate vessels against capacity and changeover constraints.',
  },
  {
    id: 'streamlit-3',
    title: 'Find the shift losing output',
    area: 'Planning & analytics',
    question: 'Where is production output slipping across lines, shifts, and cycle times?',
    description:
      'Six-page plant analytics explorer stepping from overall loss to line, shift, and next investigation (shift correlations are prompts to investigate, not proof of cause).',
    url: 'https://omaqwnth9qvnkmrsct5qyi.streamlit.app/',
    previewAlt: 'Multi-metric line and shift comparison chart highlighting cycle-time differences.',
  },
  {
    id: 'streamlit-4',
    title: 'Continuous improvement project workspace',
    area: 'Delivery & automation',
    question: 'How do DMAIC, Agile tasks, root cause, and financial checks fit in one workspace?',
    description:
      'Fictional workspace example (Meridian Precision Mfg). Hypothetical financial gains are separate from my real centrifuge commissioning work (parameters, startup faults, supervised runs, sign-off).',
    url: 'https://lbf8gpmhjivkrrcpcuukgp.streamlit.app/',
    previewAlt: 'Project milestone and improvement phase bars showing DMAIC and commissioning review steps.',
  },
  {
    id: 'streamlit-5',
    title: 'Pilot-to-production recipe calculator',
    area: 'Process & controls',
    question: 'How do ingredient weights, hops, yeast, and water change when scaling a trial batch?',
    description:
      'Scale a trial recipe for production, adjust for brewhouse efficiency, and export a brew sheet. Hop additions may not scale linearly due to utilization differences.',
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
    question: 'Why did a 50% batch stay warm when HMI and PLC both agreed the lower valve was open?',
    description: m.problemLine,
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
