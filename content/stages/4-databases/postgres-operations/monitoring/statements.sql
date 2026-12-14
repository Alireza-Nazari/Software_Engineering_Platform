\set ON_ERROR_STOP on
SELECT s.dbid, s.userid, s.queryid, s.toplevel, s.calls,
       round(s.total_exec_time::numeric, 3) AS total_ms,
       round(s.mean_exec_time::numeric, 3) AS mean_ms,
       s.rows, s.shared_blks_hit, s.shared_blks_read,
       s.temp_blks_written, left(s.query, 120) AS query_excerpt
FROM pg_stat_statements AS s
WHERE s.dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
  AND s.toplevel
ORDER BY s.total_exec_time DESC, s.queryid
LIMIT 10;

SELECT stats_reset, dealloc FROM pg_stat_statements_info;

SELECT calls, rows, query
FROM pg_stat_statements
WHERE dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
  AND userid = (SELECT oid FROM pg_roles WHERE rolname = current_user)
  AND toplevel
  AND query LIKE 'SELECT balance FROM monitoring_lab.accounts WHERE id =%';
