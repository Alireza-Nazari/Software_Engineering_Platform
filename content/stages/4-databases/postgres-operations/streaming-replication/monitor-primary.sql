-- PostgreSQL 16. Run on the primary as an administrator or monitoring role.
SELECT pg_is_in_recovery() AS in_recovery,
       current_setting('synchronous_commit') AS this_session_commit,
       current_setting('synchronous_standby_names') AS required_standbys;

SELECT application_name, state, sync_state,
       sent_lsn, write_lsn, flush_lsn, replay_lsn,
       pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn) AS replay_gap_bytes,
       write_lag, flush_lag, replay_lag
FROM pg_stat_replication
ORDER BY application_name;

SELECT pid, application_name, usename, wait_event_type, wait_event
FROM pg_stat_activity
WHERE wait_event = 'SyncRep'
ORDER BY pid;

-- A disconnected physical consumer can still cause WAL retention.
SELECT slot_name, active, restart_lsn, wal_status,
       pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn) AS retained_distance_bytes
FROM pg_replication_slots
WHERE slot_type = 'physical'
ORDER BY slot_name;
