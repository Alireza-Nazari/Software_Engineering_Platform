-- Run in a new psql session against a PostgreSQL 16 practice database.
-- Errors are intentional; automatic recovery would hide the state transitions.
\set AUTOCOMMIT on
\set ON_ERROR_STOP off
\set ON_ERROR_ROLLBACK off
\set VERBOSITY terse
\pset format unaligned
\pset tuples_only on

CREATE TEMP TABLE tx_demo (id INTEGER PRIMARY KEY);
INSERT INTO tx_demo VALUES (1);

\echo case_1_failed_block
BEGIN;
INSERT INTO tx_demo VALUES (2);
INSERT INTO tx_demo VALUES (1);
SELECT count(*) FROM tx_demo;
-- COMMIT cannot preserve an unrecovered failed transaction.
COMMIT;
SELECT id FROM tx_demo ORDER BY id;

\echo case_2_savepoint_recovery
BEGIN;
INSERT INTO tx_demo VALUES (2);
SAVEPOINT optional_row;
INSERT INTO tx_demo VALUES (1);
ROLLBACK TO SAVEPOINT optional_row;
INSERT INTO tx_demo VALUES (3);
RELEASE SAVEPOINT optional_row;
COMMIT;
SELECT id FROM tx_demo ORDER BY id;

\echo case_3_release_is_not_commit
BEGIN;
INSERT INTO tx_demo VALUES (4);
SAVEPOINT extra_row;
INSERT INTO tx_demo VALUES (5);
RELEASE SAVEPOINT extra_row;
ROLLBACK;
SELECT id FROM tx_demo ORDER BY id;

\set ON_ERROR_STOP on
DROP TABLE tx_demo;
