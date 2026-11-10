-- PostgreSQL examples from index.mdx, in reading order.
-- Each transaction rolls back its settings and temporary tables.

-- intuition
SELECT TIMESTAMPTZ '2024-01-15 09:00:00-05:00'
     = TIMESTAMPTZ '2024-01-15 14:00:00+00:00' AS same_instant;

-- calendar
BEGIN;
SET LOCAL DateStyle = 'ISO, YMD';
SELECT (DATE '2024-02-28' + 1)::text AS next_date,
       DATE '2024-03-01' - DATE '2024-02-28' AS days_apart;
SELECT (DATE '2024-01-31' + INTERVAL '1 month')::text AS next_month,
       (DATE '2024-01-31' + INTERVAL '30 days')::text AS thirty_days;
SELECT pg_typeof(DATE '2024-01-31' + 1)::text AS plus_integer,
       pg_typeof(DATE '2024-01-31' + INTERVAL '1 day')::text AS plus_interval;
ROLLBACK;

-- zones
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
ROLLBACK;

-- daylight
BEGIN;
SET LOCAL DateStyle = 'ISO, YMD';
SET LOCAL TIME ZONE 'America/New_York';
SET LOCAL IntervalStyle = 'postgres';
SELECT (TIMESTAMPTZ '2024-03-09 12:00:00-05:00'
        + INTERVAL '1 day')::text AS same_clock_tomorrow,
       (TIMESTAMPTZ '2024-03-09 12:00:00-05:00'
        + INTERVAL '24 hours')::text AS after_24_hours;
SELECT (TIMESTAMPTZ '2024-11-03 01:30:00-05:00'
        - TIMESTAMPTZ '2024-11-03 01:30:00-04:00')::text AS repeated_hour_gap;
ROLLBACK;

-- report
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

-- debug
BEGIN;
SET LOCAL DateStyle = 'ISO, YMD';
SET LOCAL TIME ZONE 'UTC';
SELECT pg_typeof(TIMESTAMP '2024-01-15 09:00:00-05:00')::text AS parsed_type;
SELECT (TIMESTAMP '2024-01-15 09:00:00-05:00')::timestamptz::text AS wrong,
       TIMESTAMPTZ '2024-01-15 09:00:00-05:00'::text AS right;
SELECT (TIMESTAMP '2024-01-15 09:00:00'
        AT TIME ZONE 'America/New_York')::text AS known_local_source;
ROLLBACK;

-- plan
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

-- settings
BEGIN;
SET LOCAL TIME ZONE 'UTC';
SET LOCAL DateStyle = 'ISO, YMD';
SHOW TimeZone;
SHOW DateStyle;
SELECT EXTRACT(TIMEZONE FROM TIMESTAMPTZ '2024-01-15 09:00:00-05:00') AS displayed_offset_seconds;
ROLLBACK;
