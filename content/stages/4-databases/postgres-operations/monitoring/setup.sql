\set ON_ERROR_STOP on
BEGIN;
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
SELECT current_setting('server_version') AS server_version,
       current_setting('shared_preload_libraries') AS preload,
       current_setting('compute_query_id') AS query_ids,
       current_setting('track_activities') AS activity_tracking,
       current_setting('pg_stat_statements.track') AS statement_tracking;
SELECT count(*) AS statement_entries FROM pg_stat_statements;
CREATE SCHEMA monitoring_lab;
CREATE TABLE monitoring_lab.accounts (
    id integer PRIMARY KEY,
    balance integer NOT NULL
);
INSERT INTO monitoring_lab.accounts (id, balance)
VALUES (10, 100), (20, 200), (30, 300);
COMMIT;
