import { readFileSync } from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const ROOT = path.join(__dirname, '../..');
const DAY = '2026-12-20';

const COLUMNS = {
  assets: 'asset_id TEXT, org_id TEXT, vehicle_type TEXT, financed_by TEXT',
  telemetry: 'asset_id TEXT, reading_ts TEXT, odometer_km REAL, battery_soc REAL',
  daily_report: 'report_date TEXT, org_id TEXT, total_km REAL',
};
type Table = keyof typeof COLUMNS;

/** An in-memory SQLite database plus the named queries from sql/data_checks.sql. */
export class TelemetryDb {
  private readonly db = new Database(':memory:');
  private readonly queries = loadQueries();

  constructor() {
    for (const [table, columns] of Object.entries(COLUMNS)) this.db.exec(`CREATE TABLE ${table} (${columns})`);
  }

  static fromCsvFiles() {
    const db = new TelemetryDb();
    for (const table of Object.keys(COLUMNS) as Table[]) db.loadCsv(table);
    return db;
  }

  insert(table: Table, rows: (string | number)[][]) {
    for (const row of rows) {
      this.db.prepare(`INSERT INTO ${table} VALUES (${row.map(() => '?').join(',')})`).run(row);
    }
  }

  run<Row>(queryName: string): Row[] {
    const sql = this.queries.get(queryName);
    if (!sql) throw new Error(`No query named "${queryName}" in sql/data_checks.sql`);
    return this.db.prepare(sql).all({ day: DAY }) as Row[];
  }

  // The supplied files have no quoted values, so splitting on commas is enough.
  private loadCsv(table: Table) {
    const text = readFileSync(path.join(ROOT, 'data', `${table}.csv`), 'utf8');
    const [header, ...rows] = text.trim().split(/\r?\n/).map((line) => line.split(','));
    const expected = COLUMNS[table].split(', ').map((column) => column.split(' ')[0]);
    if (header.join() !== expected.join()) {
      throw new Error(`${table}.csv has columns ${header.join()}, expected ${expected.join()}`);
    }
    this.insert(table, rows);
  }
}

/** Splits the .sql file at each "-- name: <name>" line. */
function loadQueries(): Map<string, string> {
  const text = readFileSync(path.join(ROOT, 'sql/data_checks.sql'), 'utf8');
  const [, ...parts] = text.split(/^-- name: (\w+)$/m);
  const queries = new Map<string, string>();
  for (let i = 0; i < parts.length; i += 2) queries.set(parts[i], parts[i + 1]);
  return queries;
}
