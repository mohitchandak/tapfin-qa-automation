-- Data checks for one day of telemetry. :day is an ISO date, e.g. 2026-12-20.
-- Timestamps are already IST, so no time-zone conversion is applied.
-- Each query starts with "-- name: <name>"; tests/data/database.ts loads them by name.

-- name: assets_without_telemetry
SELECT a.asset_id, a.org_id
FROM assets a
LEFT JOIN telemetry t ON t.asset_id = a.asset_id AND date(t.reading_ts) = :day
WHERE t.asset_id IS NULL
ORDER BY a.asset_id;

-- name: duplicate_readings
SELECT asset_id, reading_ts, COUNT(*) AS copies
FROM telemetry
WHERE date(reading_ts) = :day
GROUP BY asset_id, reading_ts
HAVING COUNT(*) > 1
ORDER BY asset_id, reading_ts;

-- name: odometer_backwards
WITH ordered AS (
    SELECT asset_id, reading_ts, odometer_km,
           LAG(odometer_km) OVER (PARTITION BY asset_id ORDER BY reading_ts) AS previous_km
    FROM telemetry
)
SELECT asset_id, reading_ts, previous_km, odometer_km
FROM ordered
WHERE odometer_km < previous_km AND date(reading_ts) = :day
ORDER BY asset_id, reading_ts;

-- name: distance_per_asset
-- Distance = last odometer reading of the day minus the first.
-- No telemetry gives NULL (unknown), not 0 (parked).
WITH ranked AS (
    SELECT asset_id, odometer_km,
           ROW_NUMBER() OVER (PARTITION BY asset_id ORDER BY reading_ts) AS from_start,
           ROW_NUMBER() OVER (PARTITION BY asset_id ORDER BY reading_ts DESC) AS from_end
    FROM telemetry
    WHERE date(reading_ts) = :day
)
SELECT a.asset_id, a.org_id, l.odometer_km - f.odometer_km AS distance_km
FROM assets a
LEFT JOIN ranked f ON f.asset_id = a.asset_id AND f.from_start = 1
LEFT JOIN ranked l ON l.asset_id = a.asset_id AND l.from_end = 1
ORDER BY a.asset_id;

-- name: report_mismatches
-- Same distance rule as above. Starts from every known organisation, so one that is
-- missing from either the report or the telemetry is listed instead of dropped.
WITH ranked AS (
    SELECT asset_id, odometer_km,
           ROW_NUMBER() OVER (PARTITION BY asset_id ORDER BY reading_ts) AS from_start,
           ROW_NUMBER() OVER (PARTITION BY asset_id ORDER BY reading_ts DESC) AS from_end
    FROM telemetry
    WHERE date(reading_ts) = :day
),
computed AS (
    SELECT a.org_id, SUM(l.odometer_km - f.odometer_km) AS km
    FROM assets a
    JOIN ranked f ON f.asset_id = a.asset_id AND f.from_start = 1
    JOIN ranked l ON l.asset_id = a.asset_id AND l.from_end = 1
    GROUP BY a.org_id
),
reported AS (
    SELECT org_id, total_km AS km FROM daily_report WHERE report_date = :day
),
orgs AS (
    SELECT org_id FROM assets UNION SELECT org_id FROM reported
)
SELECT o.org_id, c.km AS computed_km, r.km AS reported_km, c.km - r.km AS difference_km
FROM orgs o
LEFT JOIN computed c ON c.org_id = o.org_id
LEFT JOIN reported r ON r.org_id = o.org_id
WHERE c.km IS NULL OR r.km IS NULL OR ABS(c.km - r.km) > 0.01
ORDER BY o.org_id;
