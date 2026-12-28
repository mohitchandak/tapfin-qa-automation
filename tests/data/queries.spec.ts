// Proves the SQL is right: exact findings on the supplied CSVs, plus cases they do not cover.
import { expect, test } from '@playwright/test';
import { TelemetryDb } from './database';

const FINDINGS = {
  assets_without_telemetry: [{ asset_id: 'A4', org_id: 'ORG2' }],
  duplicate_readings: [{ asset_id: 'A1', reading_ts: '2026-12-20 12:00:00', copies: 2 }],
  odometer_backwards: [
    { asset_id: 'A3', reading_ts: '2026-12-20 13:00:00', previous_km: 2200, odometer_km: 2180 },
  ],
  distance_per_asset: [
    { asset_id: 'A1', org_id: 'ORG1', distance_km: 75 },
    { asset_id: 'A2', org_id: 'ORG1', distance_km: 60 },
    { asset_id: 'A3', org_id: 'ORG2', distance_km: 30 },
    { asset_id: 'A4', org_id: 'ORG2', distance_km: null },
  ],
  report_mismatches: [{ org_id: 'ORG2', computed_km: 30, reported_km: 70, difference_km: -40 }],
};

for (const [query, expected] of Object.entries(FINDINGS)) {
  test(`${query} finds exactly the known rows in the supplied data`, () => {
    expect(TelemetryDb.fromCsvFiles().run(query)).toEqual(expected);
  });
}

test('clean data has no findings', () => {
  const db = new TelemetryDb();
  db.insert('assets', [['X1', 'ORGX', '2W', 'BANK']]);
  db.insert('telemetry', [
    ['X1', '2026-12-20 08:00:00', 100, 90],
    ['X1', '2026-12-20 18:00:00', 140, 50],
  ]);
  db.insert('daily_report', [['2026-12-20', 'ORGX', 40]]);
  for (const query of ['assets_without_telemetry', 'duplicate_readings', 'odometer_backwards', 'report_mismatches']) {
    expect(db.run(query), query).toEqual([]);
  }
});

test('readings from other days do not count', () => {
  const db = new TelemetryDb();
  db.insert('assets', [['X1', 'ORGX', '2W', 'BANK']]);
  db.insert('telemetry', [
    ['X1', '2026-12-19 23:59:59', 100, 90],
    ['X1', '2026-12-21 00:00:00', 140, 50],
  ]);
  expect(db.run('assets_without_telemetry')).toEqual([{ asset_id: 'X1', org_id: 'ORGX' }]);
});

test('one bad mid-day reading does not change the distance', () => {
  const db = new TelemetryDb();
  db.insert('assets', [['X1', 'ORGX', '2W', 'BANK']]);
  db.insert('telemetry', [
    ['X1', '2026-12-20 08:00:00', 1000, 90],
    ['X1', '2026-12-20 12:00:00', 0, 70],
    ['X1', '2026-12-20 18:00:00', 1040, 50],
  ]);
  expect(db.run('distance_per_asset')).toEqual([{ asset_id: 'X1', org_id: 'ORGX', distance_km: 40 }]);
});

test('an organisation missing from either side is reported', () => {
  const db = new TelemetryDb();
  db.insert('assets', [['X1', 'NOT_REPORTED', '2W', 'BANK']]);
  db.insert('telemetry', [
    ['X1', '2026-12-20 08:00:00', 100, 90],
    ['X1', '2026-12-20 18:00:00', 140, 50],
  ]);
  db.insert('daily_report', [['2026-12-20', 'NO_ASSETS', 10]]);
  expect(db.run('report_mismatches')).toEqual([
    { org_id: 'NOT_REPORTED', computed_km: 40, reported_km: null, difference_km: null },
    { org_id: 'NO_ASSETS', computed_km: null, reported_km: 10, difference_km: null },
  ]);
});
