# Portfolio modules: build spec for Google AI Studio

James G. Real · December 2026

## How to use this spec

Build one app at a time. For each build, paste **Shared rules**, **Shared dataset** and **one module** into Google AI Studio. Export the result to GitHub, then import the repository into Vercel as its own project.

Suggested order: 1, 2, 4, then 3, 5, 6, 7, and the portfolio page last.

## Shared rules

**Stack**

- Vite, React and TypeScript. A static, client-side app that deploys to Vercel with default settings.
- No login, database, paid service or API keys. All logic must run without an AI model.
- Any simulated system (API, PLC, email service) runs in the browser and is labeled “Simulated”.

**Design**

- Dark control-room style: page `#0e171f`, panels `#17232e`, borders `#4a6172`, text `#e8eef2`, amber `#ffc65c`, teal `#7fd6c2`.
- Space Grotesk for headings, Inter for body text.
- Works on a phone and by keyboard. Status is never shown by color alone.

**Every app has**

1. An overview: the problem, the approach, a “Start demo” button and the result.
2. The demo itself, usable within 30 seconds without instructions.
3. A “How it works” tab: logic, assumptions and limits.
4. A “Reset demo” button and a link back to the portfolio.

**Honesty and privacy**

- Fictional company only: **Foothill Fermentation Co.** All data is synthetic, and each page says so.
- No real employer, customer or proprietary process data.
- Do not invent business results, testimonials or experience claims.

**Done means**

- The build passes with no TypeScript errors and no console errors.
- The main path works from a fresh load and after reset.
- Unit tests cover the calculations and rules.
- The README explains the module in under a minute of reading.

## Shared dataset

Generate from a fixed random seed so every load matches. Keep the same names and IDs across apps.

- **Tanks:** FV-01 to FV-06 (120 bbl fermenters) and BT-01 to BT-02 (bright tanks).
- **Products:** Ridge Lager, Canal IPA, Granite Stout, Orchard Wheat.
- **Batches:** 90 days, with batch ID, product, tank, start, end, planned and actual volume, status.
- **Events:** downtime, alarms and cleaning cycles, each tied to a tank and batch.
- **Materials:** malt, hops, yeast, cans and lids, with stock, lead time and reorder point.
- **Customers:** 200 fictional accounts with segment, region and order history.

## Module 1: Tank-Cooling Case File

**Shows:** structured root-cause analysis. **For:** support, controls, implementation.

**Scenario:** a half-filled tank intermittently fails to cool. The cause is a software update that overwrote a hard-coded expression, reversing the signal between the top and bottom cooling valves. The SCADA display does not match the PLC values.

**Screens**

- Ticket with symptom, impact and history.
- Evidence board: temperature trend, valve commands, PLC tags, HMI view, change log and a field check of the pneumatic lines.
- Hypothesis list the visitor marks as ruled in or out.
- Resolution: root cause, fix, verification, prevention and a printable knowledge-base article.

**Acceptance:** the visitor can reach the cause through evidence; each wrong hypothesis explains why it fails; the fault only appears at partial fill; applying the fix restores cooling on the trend.

## Module 2: Customer Go-Live Kit

**Shows:** onboarding and data migration. **For:** implementation, ERP, customer success.

**Screens**

- Short discovery form that sets the scope.
- CSV import with a built-in messy sample: duplicates, blank fields, mixed date formats and units.
- Field mapping with suggested matches.
- Validation report with row-level errors and fixes.
- Readiness checklist, test plan and one-page training guide built from the choices made.

**Acceptance:** imported data never leaves the browser; blocking errors prevent “Ready for go-live”; warnings do not; cleaned CSV and checklist can be downloaded.

## Module 3: Integration Debugger

**Shows:** API troubleshooting. **For:** technical support, solutions, integrations.

**Scenario:** orders flow from a simulated order system to a simulated warehouse system.

**Screens**

- Message log with status, filter and search.
- Request and response viewer with headers and JSON.
- Failure cases: expired token, missing field, unknown product code, rate limit, timeout and duplicate message.
- For each: plain-English cause, recommended fix, retry button and a draft customer reply from a template.

**Acceptance:** retrying without a fix fails again; the right fix succeeds; retrying a delivered order never creates a second one.

## Module 4: Ops KPI Dashboard

**Shows:** analysis that leads to a decision. **For:** analyst, operations, improvement.

**Screens**

- KPIs: yield, downtime, schedule attainment and tank utilization.
- Filters for date, product and tank.
- Trend charts and a downtime Pareto.
- “Show SQL” on every chart, with a query that matches what is displayed.
- “What I’d do next”: the largest loss, the evidence and a proposed test.

**Acceptance:** formulas are defined on screen; filters update every figure; totals match the underlying rows; recommendations are rule-based and change with the data.

## Module 5: Demand-to-Production Planner

**Shows:** planning under constraints. **For:** supply chain, planning, inventory.

**Screens**

- 12-week demand forecast per product with adjustable uplift.
- Material requirements and shortage dates based on lead times.
- Tank schedule as a timeline, with cleaning time between batches.
- Scenario comparison: a tank out of service, a late hop delivery or a demand spike.

**Acceptance:** no tank is double-booked; cleaning gaps are respected; unmet demand and shortages are listed, never hidden.

## Module 6: Automated Journey with QA Gate

**Shows:** marketing operations. **For:** lifecycle, email, revenue operations.

**Screens**

- Segment builder with a live audience count.
- Journey view: trigger, wait, condition and message.
- Email preview with personalization fields.
- QA gate: missing fallback values, broken links, no unsubscribe link, suppressed contacts.
- Simulated send and results, including an A/B comparison.

**Acceptance:** nothing sends until blocking checks pass; suppressed contacts are always excluded; no real email is sent; results are labeled simulated and small samples are flagged.

## Module 7: Tank Cellar Controls Demo

**Shows:** controls thinking. **For:** controls, SCADA, process.

**Screens**

- Overview of three fermenters with temperatures, valves and alarms.
- Tank faceplate with setpoint, auto and manual modes and interlocks.
- State sequence: idle, fill, ferment, crash cool, empty, clean.
- Fault injection: stuck valve, failed sensor, reversed valve signal, lost communication.
- Logic view showing the active rule in structured-text style, labeled as an illustration and not real PLC code.

**Acceptance:** interlocks block unsafe actions, such as filling during cleaning; every fault raises an alarm that can be acknowledged; a failed sensor closes the cooling valves and shows why.

## Portfolio page

Update the existing site at https://portfolio-site.jreal88.workers.dev/ using the control-room layout.

- Header: James Real, “Plant floor experience, turned into working tools.”
- Areas: Process & controls; Planning & analytics; Troubleshooting; Delivery & automation.
- Live cards have a real screenshot, one-line problem statement and “Launch demo” link. Unbuilt modules appear only in a small “Coming next” strip.
- Keep the five existing Streamlit links: Chemical & CIP Time Optimizer, Production Planning & Constraint Optimization, Plant Analytics, Manufacturing Project Management and Brewery Scale-Up Calculator. Take their URLs from the current site and do not change them.
- Drive the cards from one data file, so adding a module is one entry.

**Acceptance:** every link opens; no card claims to be live before its app is deployed; screenshots have alt text; the layout works at phone width.
