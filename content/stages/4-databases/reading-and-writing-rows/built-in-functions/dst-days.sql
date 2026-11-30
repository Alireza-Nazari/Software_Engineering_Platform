SET TIME ZONE 'America/Los_Angeles';

SELECT TIMESTAMPTZ '2025-03-08 12:00' + INTERVAL '1 day'    AS calendar_day_later,
       TIMESTAMPTZ '2025-03-08 12:00' + INTERVAL '24 hours' AS elapsed_day_later;
