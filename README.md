# James Real — Foothill Fermentation Portfolio Suite

Seven interactive, client-side operations, controls, analytics, and integration demos built with Vite, React, and TypeScript. Every module shares one deterministic synthetic dataset for the fictional **Foothill Fermentation Co.** (`seed: 20261229`).

No login, database, backend server, or API keys are required. All simulated systems (PLC, SCADA, REST API, email service) run strictly in the browser and are labeled **Simulated**.

## Included Modules

1. **Tank-Cooling Case File** — Root-cause investigation of a partial-fill valve expression bug with trend replay, HMI/PLC mismatch table, hypothesis checks, and printable KB article.
2. **Customer Go-Live Kit** — Browser-only CSV import, suggested field mapping, blocking vs. warning validation gates, auto-fix/dedupe, and downloadable cleaned CSV + readiness checklist.
3. **Integration Debugger** — Simulated Order → Warehouse API message log covering 6 failure modes, JSON inspector, idempotent retries, and customer reply templates.
4. **Ops KPI Dashboard** — Yield, downtime, schedule attainment, and tank utilization with formulas, dynamic filters, downtime Pareto, matching SQL views, and rule-based recommendations.
5. **Demand-to-Production Planner** — 12-week forecast uplift, scenario comparisons, material shortage dates, and a CIP-spaced Gantt fermenter schedule guaranteeing zero double-bookings.
6. **Automated Journey with QA Gate** — Segment builder over 200 fictional accounts, personalization preview, blocking QA checks, mandatory suppression exclusion, and simulated A/B results.
7. **Tank Cellar Controls Demo** — Three simulated fermenters with Auto/Manual faceplates, state interlocks, fault injection (including failed-sensor fail-safe), alarms, and structured-text illustration.

## Commands

```bash
npm install
npm run dev      # Local dev server
npm run test     # Run unit tests (node:test via tsx)
npm run build    # Static production build (ready for Vercel default settings)
```

## Portfolio Data Source

All 7 interactive modules and all 5 live Streamlit apps are driven from one unified list in `src/data/modules.ts`.
