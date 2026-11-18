-- PostgreSQL 16.14 examples from index.mdx, in reading order.
-- Run: psql -X -v ON_ERROR_STOP=1 -d postgres -f examples.sql
-- Transactions roll back their settings and temporary tables.
-- The database-default command is opt-in: add -v configure_database=1.
-- That command requires an owned database named mydb and changes its default.

-- Same instant, different clock readings — PostgreSQL
SELECT TIMESTAMPTZ '2024-01-15 09:00:00-05:00'
     = TIMESTAMPTZ '2024-01-15 14:00:00+00:00' AS same_instant;

-- Conversion stepper view 1
BEGIN;
SET LOCAL DateStyle = 'ISO, YMD';
SET LOCAL TIME ZONE 'UTC';
SELECT TIMESTAMP '2024-01-15 09:00:00' AS local_start; -- <== you are here
SELECT (TIMESTAMP '2024-01-15 09:00:00' AT TIME ZONE 'America/New_York') AS resolved_instant;
SET TIME ZONE 'UTC'; SELECT TIMESTAMPTZ '2024-01-15 14:00:00+00' AS utc_display;
SET TIME ZONE 'America/New_York'; SELECT TIMESTAMPTZ '2024-01-15 14:00:00+00' AS ny_display;
SELECT (TIMESTAMPTZ '2024-01-15 14:00:00+00' AT TIME ZONE 'America/New_York') AS back_to_local;
ROLLBACK;

-- Conversion stepper view 2
BEGIN;
SET LOCAL DateStyle = 'ISO, YMD';
SET LOCAL TIME ZONE 'UTC';
SELECT TIMESTAMP '2024-01-15 09:00:00' AS local_start;
SELECT (TIMESTAMP '2024-01-15 09:00:00' AT TIME ZONE 'America/New_York') AS resolved_instant; -- <== you are here
SET TIME ZONE 'UTC'; SELECT TIMESTAMPTZ '2024-01-15 14:00:00+00' AS utc_display;
SET TIME ZONE 'America/New_York'; SELECT TIMESTAMPTZ '2024-01-15 14:00:00+00' AS ny_display;
SELECT (TIMESTAMPTZ '2024-01-15 14:00:00+00' AT TIME ZONE 'America/New_York') AS back_to_local;
ROLLBACK;

-- Conversion stepper view 3
BEGIN;
SET LOCAL DateStyle = 'ISO, YMD';
SET LOCAL TIME ZONE 'UTC';
SELECT TIMESTAMP '2024-01-15 09:00:00' AS local_start;
SELECT (TIMESTAMP '2024-01-15 09:00:00' AT TIME ZONE 'America/New_York') AS resolved_instant;
SET TIME ZONE 'UTC'; SELECT TIMESTAMPTZ '2024-01-15 14:00:00+00' AS utc_display;
SET TIME ZONE 'America/New_York'; SELECT TIMESTAMPTZ '2024-01-15 14:00:00+00' AS ny_display; -- <== you are here
SELECT (TIMESTAMPTZ '2024-01-15 14:00:00+00' AT TIME ZONE 'America/New_York') AS back_to_local;
ROLLBACK;

-- Conversion stepper view 4
BEGIN;
SET LOCAL DateStyle = 'ISO, YMD';
SET LOCAL TIME ZONE 'UTC';
SELECT TIMESTAMP '2024-01-15 09:00:00' AS local_start;
SELECT (TIMESTAMP '2024-01-15 09:00:00' AT TIME ZONE 'America/New_York') AS resolved_instant;
SET TIME ZONE 'UTC'; SELECT TIMESTAMPTZ '2024-01-15 14:00:00+00' AS utc_display;
SET TIME ZONE 'America/New_York'; SELECT TIMESTAMPTZ '2024-01-15 14:00:00+00' AS ny_display;
SELECT (TIMESTAMPTZ '2024-01-15 14:00:00+00' AT TIME ZONE 'America/New_York') AS back_to_local; -- <== you are here
ROLLBACK;

-- 01-calendar.sql
BEGIN;
SET LOCAL DateStyle = 'ISO, YMD';
SELECT (DATE '2024-02-28' + 1)::text AS next_date,
       DATE '2024-03-01' - DATE '2024-02-28' AS days_apart;
SELECT (DATE '2024-01-31' + INTERVAL '1 month')::text AS next_month,
       (DATE '2024-01-31' + INTERVAL '30 days')::text AS thirty_days;
SELECT pg_typeof(DATE '2024-01-31' + 1)::text AS plus_integer,
       pg_typeof(DATE '2024-01-31' + INTERVAL '1 day')::text AS plus_interval;
SELECT (TIMESTAMPTZ '2024-01-15 00:00+00'
        AT TIME ZONE 'America/Los_Angeles')::date AS invented_midnight,
       DATE '2024-01-15' AS birthday;
ROLLBACK;

-- 02-zones.sql
BEGIN;
SET LOCAL DateStyle = 'ISO, YMD';
SET LOCAL TIME ZONE 'UTC';
SELECT TIMESTAMP '2024-01-15 09:00:00-05:00'::text AS wall_clock,
       TIMESTAMPTZ '2024-01-15 09:00:00-05:00'::text AS instant;
SELECT (TIMESTAMP '2024-01-15 09:00:00'
        AT TIME ZONE 'America/New_York')::text AS interpreted,
       (TIMESTAMPTZ '2024-01-15 14:00:00+00:00'
        AT TIME ZONE 'America/New_York')::text AS local_reading;
SET LOCAL TIME ZONE 'America/New_York';
SELECT TIMESTAMPTZ '2024-01-15 14:00:00+00:00'::text AS new_display;
SET LOCAL IntervalStyle = 'postgres';
SELECT TIMESTAMPTZ '2024-07-15 09:00-05:00'::text AS fixed_offset,
       (TIMESTAMP '2024-07-15 09:00'
        AT TIME ZONE 'America/New_York')::text AS named_zone,
       (TIMESTAMPTZ '2024-07-15 09:00-05:00'
        - (TIMESTAMP '2024-07-15 09:00'
           AT TIME ZONE 'America/New_York'))::text AS difference;
ROLLBACK;

-- 03-daylight-saving.sql
BEGIN;
SET LOCAL DateStyle = 'ISO, YMD';
SET LOCAL TIME ZONE 'America/New_York';
SET LOCAL IntervalStyle = 'postgres';
SELECT INTERVAL '1 month' = INTERVAL '30 days' AS month_eq_30d,
       INTERVAL '1 day' = INTERVAL '24 hours' AS day_eq_24h;
SELECT (TIMESTAMPTZ '2024-01-31 12:00-05'
        + INTERVAL '1 month')::text AS plus_month,
       (TIMESTAMPTZ '2024-01-31 12:00-05'
        + INTERVAL '30 days')::text AS plus_30_days;
SELECT (TIMESTAMPTZ '2024-03-09 12:00:00-05:00'
        + INTERVAL '1 day')::text AS same_clock_tomorrow,
       (TIMESTAMPTZ '2024-03-09 12:00:00-05:00'
        + INTERVAL '24 hours')::text AS after_24_hours;
SELECT (TIMESTAMPTZ '2024-11-03 01:30:00-05:00'
        - TIMESTAMPTZ '2024-11-03 01:30:00-04:00')::text AS repeated_hour_gap;
ROLLBACK;

-- 04-gaps-and-overlaps.sql
BEGIN;
SET LOCAL TIME ZONE 'America/New_York';
SET LOCAL DateStyle = 'ISO, YMD';
SELECT (TIMESTAMP '2024-03-10 02:30'
        AT TIME ZONE 'America/New_York')::text AS gap;
SELECT (TIMESTAMP '2024-11-03 01:30'
        AT TIME ZONE 'America/New_York')::text AS overlap;
ROLLBACK;

-- 05-report.sql
BEGIN;
SET LOCAL TIME ZONE 'UTC';
CREATE TEMP TABLE report_events (
    id integer,
    occurred_at timestamptz
);
INSERT INTO report_events VALUES
    (1, TIMESTAMPTZ '2024-03-10 04:59:59+00:00'),
    (2, TIMESTAMPTZ '2024-03-10 05:00:00+00:00'),
    (3, TIMESTAMPTZ '2024-03-11 03:59:59.999999+00:00'),
    (4, TIMESTAMPTZ '2024-03-11 04:00:00+00:00');
SELECT id
FROM report_events
WHERE occurred_at >= (TIMESTAMP '2024-03-10 00:00:00'
                      AT TIME ZONE 'America/New_York')
  AND occurred_at <  (TIMESTAMP '2024-03-11 00:00:00'
                      AT TIME ZONE 'America/New_York')
ORDER BY id;
ROLLBACK;

-- 06-lost-offset.sql
BEGIN;
SET LOCAL DateStyle = 'ISO, YMD';
SET LOCAL TIME ZONE 'UTC';
SELECT pg_typeof(TIMESTAMP '2024-01-15 09:00:00-05:00')::text AS parsed_type;
SELECT (TIMESTAMP '2024-01-15 09:00:00-05:00')::timestamptz::text AS wrong,
       TIMESTAMPTZ '2024-01-15 09:00:00-05:00'::text AS right;
SELECT (TIMESTAMP '2024-01-15 09:00:00'
        AT TIME ZONE 'America/New_York')::text AS known_local_source;
ROLLBACK;

-- 08-query-plan.sql
BEGIN;
SET LOCAL TIME ZONE 'UTC';
CREATE TEMP TABLE plan_events (occurred_at timestamptz);
INSERT INTO plan_events VALUES
    (TIMESTAMPTZ '2024-01-15 12:00:00+00:00'),
    (TIMESTAMPTZ '2024-01-15 14:00:00+00:00');
CREATE INDEX ON plan_events (occurred_at);
ANALYZE plan_events;
EXPLAIN (COSTS OFF)
SELECT occurred_at FROM plan_events
WHERE occurred_at >= TIMESTAMPTZ '2024-01-15 13:00:00+00:00'
ORDER BY occurred_at;
ROLLBACK;

-- 09-database-default.sql
\if :{?configure_database}
ALTER DATABASE mydb SET timezone = 'UTC';
\endif

-- 10-zone-names.sql
SELECT name FROM pg_timezone_names WHERE name LIKE 'America/New%';

-- 11-settings.sql
BEGIN;
SET LOCAL TIME ZONE 'UTC';
SET LOCAL DateStyle = 'ISO, YMD';
SHOW TimeZone;
SHOW DateStyle;
SELECT EXTRACT(TIMEZONE FROM TIMESTAMPTZ '2024-01-15 09:00:00-05:00') AS displayed_offset_seconds;
ROLLBACK;
