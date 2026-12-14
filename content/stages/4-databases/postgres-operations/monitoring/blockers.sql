\set ON_ERROR_STOP on
SELECT w.pid AS waiting_pid, w.application_name AS waiting_app,
       w.state AS waiting_state, w.wait_event_type,
       p.blocking_pid, b.application_name AS blocking_app,
       b.state AS blocking_state,
       clock_timestamp() - b.xact_start AS blocking_transaction_age
FROM pg_stat_activity AS w
CROSS JOIN LATERAL unnest(pg_blocking_pids(w.pid)) AS p(blocking_pid)
LEFT JOIN pg_stat_activity AS b ON b.pid = p.blocking_pid
WHERE w.datname = current_database()
  AND w.backend_type = 'client backend'
  AND w.pid <> pg_backend_pid()
ORDER BY w.pid, p.blocking_pid;
