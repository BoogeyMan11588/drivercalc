# DriverCalc Operations Platform Roadmap

## Product direction

Evolve the current driver calculator into a configurable fleet and workforce operations planner. Keep the existing calculator available while the broader planning modules are introduced.

## Navigation and modules

- **Dashboard:** active jobs, vehicles in scope, staffing requirement, projected completion, bottlenecks, weather outlook.
- **Job planner:** jobs, vehicle batches, pickup/drop-off locations, priorities, target windows, status and job-level resource assignments.
- **Operations planning:** user-defined operating areas, work types, scope, routes, pickup/drop-off points, cycle-time estimates, staffing requirements and deadlines.
- **Fleet management:** asset records, physical capacity, availability, maintenance status and staff assignments. Fleet records do not prescribe operating times.
- **Workforce planner:** driver roster, availability, shift duration, breaks, assignments, overtime and staffing gaps.
- **Analytics:** theoretical vs operational capacity, vehicles per driver, cycle time, labor hours per vehicle, actual vs estimated output.
- **Reports:** daily staffing, movement summaries, labor projections, overtime and printable/exportable reports.
- **Settings:** operating locations, planning assumptions, units, shift templates and weather preferences.

## Weather outlook

The first weather integration uses Open-Meteo:
- Browser geolocation after an explicit user action.
- Manual US ZIP-code lookup through the Open-Meteo Geocoding API.
- Store the selected location locally in the browser.
- Show current conditions and a 7-day forecast.
- Flag forecast conditions that may affect outdoor vehicle movement: high precipitation probability, strong wind, snow/storm risk, freezing temperatures and extreme heat.
- Treat these flags as planning indicators, not official weather alerts.
- Revisit API licensing and service terms before commercial distribution.

## Delivery phases

### Phase 1 — Stabilize the calculation engine
- Extract calculation logic from the UI into tested pure functions.
- Correct missed-deadline utilization, reverse-mode deadline assumptions, zero-duration cycles and time formatting.
- Add input validation and automated unit tests.
- Remove the TypeScript build-error bypass after fixing reported errors.
- Audit unused dependencies, database scaffolding and bundled demo assets.

### Phase 2 — Operations foundation
- Introduce shared application navigation and dashboard layout.
- Model jobs, batches, locations, routes, shuttles and workforce entities.
- Add configurable operating assumptions and validation.
- Preserve the current calculator as a standalone planning tool.
- Add job-level assignments for multiple staff members and fleet assets, with availability checks across planned and active movements. (In progress)

### Phase 3 — Scheduling and workforce
- Add shift templates, breaks, driver availability and overtime.
- Model shuttle schedules and route capacity rather than relying only on a throughput warning.
- Calculate operational capacity separately from theoretical capacity.
- Add movement batches and schedule resource allocations against operating windows.

### Phase 4 — Performance and reporting
- Capture actual work results.
- Compare planned versus actual cycle times and output.
- Add labor-hour and overtime analytics.
- Add CSV and printable management reports.

### Phase 5 — Persistence and multi-user readiness
- Decide whether the deployment needs a database and authentication.
- Add saved jobs, locations, schedules and historical results.
- Add role-based access only if multiple users will share operational data.

## Design principles

- Keep calculations independent from React components.
- Make assumptions visible and editable by the user.
- Keep fleet asset records separate from job-, route- and area-specific operating assumptions.
- Separate theoretical, operational and actual performance.
- Do not treat weather forecasts as safety instructions.
- Keep sensitive workforce data out of public URLs and client-side logs.
- Build the initial workflow around vehicle logistics, but make job types and operating rules configurable.
