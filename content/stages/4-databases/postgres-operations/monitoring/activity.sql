\set ON_ERROR_STOP on
SELECT state, backend_type
FROM pg_stat_activity
WHERE pid = pg_backend_pid();

SELECT pid, application_name, state, wait_event_type, wait_event,
       CASE WHEN state = 'active'
            THEN clock_timestamp() - query_start END AS query_age,
       clock_timestamp() - xact_start AS transaction_age,
       clock_timestamp() - state_change AS state_age,
       left(query, 100) AS query_excerpt
FROM pg_stat_activity
WHERE datname = current_database()
  AND backend_type = 'client backend'
  AND pid <> pg_backend_pid()
  AND state IN ('active', 'idle in transaction', 'idle in transaction (aborted)')
ORDER BY xact_start NULLS LAST, query_start;
