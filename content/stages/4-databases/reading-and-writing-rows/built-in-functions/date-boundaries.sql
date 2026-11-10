SET TIME ZONE 'UTC';

SELECT CAST(TIMESTAMPTZ '2025-01-01 00:30:00+00'
            AT TIME ZONE 'UTC' AS date) AS utc_day,
       CAST(TIMESTAMPTZ '2025-01-01 00:30:00+00'
            AT TIME ZONE 'America/Los_Angeles' AS date) AS local_day;

SELECT extract(year FROM TIMESTAMP '2025-02-18 14:35:00') AS year_number,
       date_trunc('month', TIMESTAMP '2025-02-18 14:35:00') AS month_start,
       DATE '2025-02-18' + 3 AS three_days_later;
