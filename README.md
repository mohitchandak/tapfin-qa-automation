# TapFin QA take-home

UI tests (Sauce Demo), API tests (Restful Booker) and SQL data checks, in TypeScript with Playwright. All five tasks are covered, including the bonus items.

## Run it

Needs Node.js 20 or newer. `.nvmrc` pins the local major version, and GitHub Actions uses Node 20. Playwright is upgraded to the latest stable release, 1.66.1.

```bash
npm ci && npx playwright install chromium
npm run typecheck && npm test
npm run test:gate
```

`npm test` should pass. **`npm run test:gate` should fail with 4 messages**: it is the data quality gate, and the supplied CSVs contain four real problems (D1–D4). `npm run report` opens the HTML report of the last run.

## Structure

| Path | What and why |
|---|---|
| `tests/ui/` | Page objects (`pages.ts`) hold locators and actions; tests hold assertions. Locators use the app's `data-test` attributes. `login.setup.ts` logs in once and the other tests reuse that session, except the login tests. |
| `tests/api/` | A thin client with no retries. A fixture creates each test's booking and deletes it afterwards, even on failure. Zod checks the response shape. |
| `sql/data_checks.sql` | The five queries, in one place. |
| `tests/data/` | Loads the CSVs into in-memory SQLite. `queries.spec.ts` proves the SQL is right. `data-quality.spec.ts` is the gate that fails on bad data. |
| `playwright.config.ts` | One test runner for everything, split into projects: `api`, `data`, `data-gate`, `ui`. |
| `.github/workflows/qa.yml` | API and data tests, then UI in parallel. Saves HTML reports, plus traces and screenshots of failed UI tests. The gate's result goes on the run summary but does not block the pipeline, because its failures are expected here. |

## How distance is defined (query 4)

**Last odometer reading of the day minus the first.** Results: A1 75 km, A2 60 km, A3 30 km, A4 unknown (no data, so not 0).

- The duplicate A1 reading changes nothing, because duplicates do not move the first or last value.
- A3 goes 2200 → 2180 → 2230, so its answer depends on the rule: last − first gives 30 km, max − min gives 50 km. I chose last − first because one bad mid-day reading cannot change it; with max − min, a single glitch to 0 would add thousands of km. It is still wrong if the first or last reading is bad, so A3 should be treated as unconfirmed.
- ORG2 does not match the report under either rule.

## Bugs found

**Data**

| # | Check | Expected | Actual |
|---|---|---|---|
| D1 | Assets with no telemetry on 20 Dec | None | A4 (ORG2) has no readings |
| D2 | Duplicate asset + timestamp | None | A1 has two rows at 12:00 |
| D3 | Odometer against previous reading | Never decreases | A3 drops from 2200 to 2180 km at 13:00 |
| D4 | Computed total against `daily_report` | Equal | ORG2: computed 30 km, reported 70 km, difference −40. ORG1 matches at 135 |

Possible cause of D4: 70 is what you get by adding A3's movements and ignoring direction (20 + 50). The report may be counting the backwards jump as distance; this needs checking in the report code.

**Restful Booker API** (each is pinned by a test, so we notice if it changes)

| # | Steps | Expected | Actual |
|---|---|---|---|
| B1 | `POST /booking` without `firstname` | 400 with a reason | 500 Internal Server Error |
| B2 | `POST /auth` with a wrong password | 401 | 200 with `{"reason": "Bad credentials"}` |
| B3 | `POST /booking` with checkout before checkin | 400 | 200, booking is saved |
| B4 | `POST /booking` with `totalprice` 123.45 | 123.45 stored, or 400 | 200, stored as 123 |
| B5 | `DELETE /booking/{id}` with a token | 200 or 204 | 201 Created |

**Sauce Demo:** no defects found in the flows tested.

## With two more days

- Run the UI tests in Firefox and WebKit, and as `problem_user` and `performance_glitch_user`.
- API: test each required field and wrong types, `PATCH`, and search filters; add response-time checks.
- Data: check for impossible jumps, battery outside 0–100, and unknown asset IDs; agree with the data owner how to correct bad readings.
- Publish the HTML report to GitHub Pages and track flaky tests over time.

## AI tools

AI assistants were used throughout. One drafted a first version in Python. Claude Code then reviewed it against the brief, rewrote it in TypeScript (tests, SQL and workflow), and drafted this README.
