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
  number: string;
  title: string;
  area: PortfolioArea;
  audience: string;
  problemLine: string;
  approachLine: string;
  resultLine: string;
  live: boolean;
  /** Alt text for the module preview schematic shown on portfolio cards */
  previewAlt: string;
}

export interface LegacyStreamlitLink {
  title: string;
  area: PortfolioArea;
  description: string;
  /** Replace with exact Streamlit deployment URLs from portfolio-site.jreal88.workers.dev */
  url: string;
  urlNote: string;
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
    number: '01',
    title: 'Tank-Cooling Case File',
    area: 'Troubleshooting',
    audience: 'Support, Controls, Implementation',
    problemLine: 'A half-filled fermenter intermittently fails to cool after a software update.',
    approachLine: 'Trace PLC tags, HMI views, pneumatic lines, and change logs to rule hypotheses in or out.',
    resultLine: 'Isolates a reversed valve expression at partial fill and verifies restored cooling.',
    live: true,
    previewAlt: 'Temperature trend and split cooling valve signal schematic comparing HMI versus PLC values.',
  },
  {
    id: 'go-live',
    number: '02',
    title: 'Customer Go-Live Kit',
    area: 'Delivery & automation',
    audience: 'Implementation, ERP, Customer Success',
    problemLine: 'Messy customer spreadsheets stall ERP onboarding and hide blocking data issues.',
    approachLine: 'Browser-only CSV import, suggested field mapping, row-level validation, and readiness gates.',
    resultLine: 'Produces a downloadable cleaned CSV, checklist, test plan, and one-page training guide.',
    live: true,
    previewAlt: 'Data migration pipeline showing CSV mapping, validation gate, and readiness checklist.',
  },
  {
    id: 'integration',
    number: '03',
    title: 'Integration Debugger',
    area: 'Troubleshooting',
    audience: 'Technical Support, Solutions, Integrations',
    problemLine: 'Failed orders between order and warehouse APIs create delays and duplicate-order risk.',
    approachLine: 'Inspect headers and JSON payloads across six failure modes, apply the fix, and retry safely.',
    resultLine: 'Enforces idempotent delivery retries and generates a template-based customer reply.',
    live: true,
    previewAlt: 'Simulated API message flow showing request/response JSON inspection and retry status.',
  },
  {
    id: 'ops-kpi',
    number: '04',
    title: 'Ops KPI Dashboard',
    area: 'Planning & analytics',
    audience: 'Analyst, Operations, Improvement',
    problemLine: 'Raw batch logs rarely point clearly to the single largest operational loss.',
    approachLine: 'Compute yield, downtime, attainment, and utilization with transparent formulas and SQL.',
    resultLine: 'Highlights the top loss driver in a downtime Pareto with a rule-based next experiment.',
    live: true,
    previewAlt: 'Operations dashboard showing KPI cards, downtime Pareto bars, and matching SQL query view.',
  },
  {
    id: 'planner',
    number: '05',
    title: 'Demand-to-Production Planner',
    area: 'Planning & analytics',
    audience: 'Supply Chain, Planning, Inventory',
    problemLine: 'Fixed tank capacity and ingredient lead times clash with shifting demand.',
    approachLine: 'Project 12-week demand, BOM shortages, CIP-spaced tank schedules, and stress scenarios.',
    resultLine: 'Guarantees zero double-booked tanks while surfacing unmet demand and material shortages.',
    live: true,
    previewAlt: 'Gantt tank timeline with cleaning gaps and material shortage alert markers.',
  },
  {
    id: 'journey-qa',
    number: '06',
    title: 'Automated Journey with QA Gate',
    area: 'Delivery & automation',
    audience: 'Lifecycle, Email, Revenue Operations',
    problemLine: 'Unchecked campaigns risk missing fallbacks, broken links, or emailing suppressed accounts.',
    approachLine: 'Build a segment from 200 synthetic accounts, preview tokens, and enforce automated QA checks.',
    resultLine: 'Blocks simulated sends until checks pass, excludes suppressions, and flags small samples.',
    live: true,
    previewAlt: 'Automated journey sequence flow with QA gate checks and simulated A/B comparison.',
  },
  {
    id: 'cellar-controls',
    number: '07',
    title: 'Tank Cellar Controls Demo',
    area: 'Process & controls',
    audience: 'Controls, SCADA, Process',
    problemLine: 'Unsafe manual actions or sensor failures can spoil a batch or compromise tank cleaning.',
    approachLine: 'Operate three simulated fermenters with state sequences, interlocks, and fault injection.',
    resultLine: 'Blocks unsafe transitions, raises acknowledgeable alarms, and fails cooling valves closed.',
    live: true,
    previewAlt: 'Three-fermenter cellar overview with valve positions, interlock status, and structured-text rule view.',
  },
];

export interface PortfolioToolEntry {
  id: string;
  number: string;
  title: string;
  area: PortfolioArea;
  audience: string;
  problemLine: string;
  kind: 'interactive' | 'streamlit';
  moduleId?: Exclude<ModuleId, 'portfolio'>;
  externalUrl?: string;
  previewAlt: string;
}

export const PORTFOLIO_SITE_URL = 'https://portfolio-site.jreal88.workers.dev/';

/**
 * Existing Streamlit applications with their exact deployed URLs,
 * unified directly alongside the 7 interactive React modules.
 */
export const EXISTING_STREAMLIT_APPS: LegacyStreamlitLink[] = [
  {
    title: 'Chemical & CIP Time Optimizer',
    area: 'Process & controls',
    description: 'Models cleaning-in-place cycle durations and chemical dosing windows.',
    url: 'https://cipoptimizerpy-mz2u86horpql9znpscawvf.streamlit.app/',
    urlNote: 'Streamlit app',
  },
  {
    title: 'Production Planning & Constraint Optimization',
    area: 'Planning & analytics',
    description: 'Explores batch scheduling trade-offs against tank and crew constraints.',
    url: 'https://manufacturingportfolio-sop6gpqxjuapqms5fntep4.streamlit.app/',
    urlNote: 'Streamlit app',
  },
  {
    title: 'Plant Analytics',
    area: 'Planning & analytics',
    description: 'Interactive breakdown of production metrics, cycle times, and bottlenecks.',
    url: 'https://omaqwnth9qvnkmrsct5qyi.streamlit.app/',
    urlNote: 'Streamlit app',
  },
  {
    title: 'Manufacturing Project Management',
    area: 'Delivery & automation',
    description: 'Tracks capital and process-improvement milestones across workstreams.',
    url: 'https://lbf8gpmhjivkrrcpcuukgp.streamlit.app/',
    urlNote: 'Streamlit app',
  },
  {
    title: 'Brewery Scale-Up Calculator',
    area: 'Process & controls',
    description: 'Calculates vessel sizing, utilities, and batch throughput during expansion.',
    url: 'https://breweryscaleuppy-aomdvk8qrcceabwbehiupa.streamlit.app/',
    urlNote: 'Streamlit app',
  },
];

const STREAMLIT_PREVIEW_ALTS: Record<string, string> = {
  'Chemical & CIP Time Optimizer': 'CIP cleaning phase timeline comparing caustic, acid, and rinse durations.',
  'Production Planning & Constraint Optimization': 'Constraint optimization chart balancing tank capacity against batch demand.',
  'Plant Analytics': 'Multi-metric plant analytics trend lines highlighting cycle-time bottlenecks.',
  'Manufacturing Project Management': 'Milestone schedule bars tracking engineering and commissioning workstreams.',
  'Brewery Scale-Up Calculator': 'Vessel sizing bars scaling from pilot tanks to production cellar capacity.',
};

export const UNIFIED_PORTFOLIO_TOOLS: PortfolioToolEntry[] = [
  ...EXISTING_STREAMLIT_APPS.map((app, idx) => ({
    id: `streamlit-${idx + 1}`,
    number: String(idx + 1).padStart(2, '0'),
    title: app.title,
    area: app.area,
    audience: 'Streamlit app',
    problemLine: app.description,
    kind: 'streamlit' as const,
    externalUrl: app.url,
    previewAlt: STREAMLIT_PREVIEW_ALTS[app.title] ?? app.description,
  })),
  ...PORTFOLIO_MODULES.filter((m) => m.live).map((m, idx) => ({
    id: m.id,
    number: String(EXISTING_STREAMLIT_APPS.length + idx + 1).padStart(2, '0'),
    title: m.title,
    area: m.area,
    audience: m.audience,
    problemLine: m.problemLine,
    kind: 'interactive' as const,
    moduleId: m.id,
    previewAlt: m.previewAlt,
  })),
];
