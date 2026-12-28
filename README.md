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


 
