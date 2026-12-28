// Data quality gate: each test fails, naming the bad rows, when the CSVs contain a problem.
// All four fail on the supplied CSVs because that data really is wrong (see README, D1-D4).
import { test } from '@playwright/test';
import { TelemetryDb } from './database';

const db = TelemetryDb.fromCsvFiles();

function failIfAny(problem: string, badRows: string[]) {
  if (badRows.length > 0) throw new Error(`${problem}:\n  ${badRows.join('\n  ')}`);
}

const km = (value: number | null) => (value === null ? 'no data' : `${value} km`);

test('every asset has telemetry', () => {
  const rows = db.run<{ asset_id: string; org_id: string }>('assets_without_telemetry');
  failIfAny('Assets with no telemetry for the day', rows.map((r) => `${r.asset_id} (${r.org_id})`));
});

test('no duplicate readings', () => {
  const rows = db.run<{ asset_id: string; reading_ts: string; copies: number }>('duplicate_readings');
  failIfAny(
    'Duplicate readings (same asset and timestamp)',
    rows.map((r) => `${r.asset_id} at ${r.reading_ts}: ${r.copies} rows`),
  );
});

test('odometer never goes backwards', () => {
  const rows = db.run<{ asset_id: string; reading_ts: string; previous_km: number; odometer_km: number }>(
    'odometer_backwards',
  );
  failIfAny(
    'Odometer went backwards',
    rows.map((r) => `${r.asset_id} at ${r.reading_ts}: ${km(r.previous_km)} -> ${km(r.odometer_km)}`),
  );
});

test('lender report matches telemetry', () => {
  const rows = db.run<{
    org_id: string;
    computed_km: number | null;
    reported_km: number | null;
    difference_km: number | null;
  }>('report_mismatches');
  failIfAny(
    'Lender report does not match telemetry',
    rows.map(
      (r) =>
        `${r.org_id}: computed ${km(r.computed_km)}, reported ${km(r.reported_km)}, difference ${km(r.difference_km)}`,
    ),
  );
});
