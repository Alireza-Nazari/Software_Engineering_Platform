-- Companion to "Long transactions and what they cost". Verified on PostgreSQL 17.12.
-- Each experiment needs TWO psql sessions (A and B); run the lines marked A and B in order.
-- Setup (either session):
CREATE TABLE accounts (id int PRIMARY KEY, owner text NOT NULL, balance int NOT NULL);
INSERT INTO accounts VALUES (1, 'ana', 100), (2, 'ben', 100), (3, 'cy', 100);

-- Lab 1: a lock lasts until COMMIT or ROLLBACK.
-- A: BEGIN; UPDATE accounts SET balance = balance - 10 WHERE id = 1;
-- B: UPDATE accounts SET balance = balance + 10 WHERE id = 1;   -- waits
-- C (third session):
SELECT state, wait_event_type, wait_event, left(query, 52) AS query
FROM pg_stat_activity
WHERE datname = current_database() AND pid <> pg_backend_pid()
ORDER BY backend_start;
-- C: which lock is B waiting for?
SELECT l.locktype, l.granted, a.state, left(a.query, 52) AS query
FROM pg_locks AS l
JOIN pg_stat_activity AS a ON a.pid = l.pid
WHERE l.locktype = 'transactionid' AND NOT l.granted
  AND a.datname = current_database();
-- A: COMMIT;   -- B now finishes

-- Check the version first: SELECT version();   (labs verified on PostgreSQL 17.12)
-- Lab 2: an open snapshot stops VACUUM. Needs a table with autovacuum off.
CREATE TABLE events (id int PRIMARY KEY, payload text);
INSERT INTO events SELECT g, repeat('x', 100) FROM generate_series(1, 10000) AS g;
ALTER TABLE events SET (autovacuum_enabled = false);
-- A: BEGIN ISOLATION LEVEL REPEATABLE READ; SELECT count(*) FROM events;
-- B: DELETE FROM events WHERE id <= 9000;
-- B: VACUUM (VERBOSE) events;     -- "9000 are dead but not yet removable"
-- A: COMMIT;
-- B: VACUUM (VERBOSE) events;     -- "9000 removed"

-- Lab 2b: which idle transactions hold VACUUM back? Refill events, then repeat with each A:
--   A1: BEGIN; SELECT count(*) FROM events;                          -- READ COMMITTED, read only: VACUUM removes 9000
--   A2: BEGIN; UPDATE accounts SET balance = balance WHERE id = 1;   -- READ COMMITTED, wrote: 0 removed
--   A3: BEGIN ISOLATION LEVEL REPEATABLE READ; SELECT count(*) FROM events;   -- 0 removed
-- C (while A is idle):
SELECT state, backend_xid IS NOT NULL AS has_xid, backend_xmin IS NOT NULL AS has_xmin
FROM pg_stat_activity
WHERE datname = current_database() AND state = 'idle in transaction';

-- Lab 3: DDL queues behind an old reader, and new readers queue behind the DDL.
-- A: BEGIN; SELECT count(*) FROM accounts;
-- B: ALTER TABLE accounts ADD COLUMN note text;   -- waits for A
-- C: SELECT count(*) FROM accounts;               -- waits behind B
-- D:
SELECT state, wait_event_type AS wait_type,
       cardinality(pg_blocking_pids(pid)) AS blockers, left(query, 38) AS query
FROM pg_stat_activity
WHERE datname = current_database() AND pid <> pg_backend_pid()
ORDER BY backend_start;

-- Lab 4: timeouts.
-- SET idle_in_transaction_session_timeout = '2s'; BEGIN; UPDATE ...; (wait 3 s; the session is killed)
-- SET lock_timeout = '500ms';       (a waiting UPDATE fails instead of queueing forever)
-- SET transaction_timeout = '2s';   (PostgreSQL 17 and later; limits the whole transaction)
-- SET statement_timeout = '300ms';  (limits one statement)

-- Lab 5: find old transactions.
SELECT state,
       now() - xact_start > interval '2 seconds' AS txn_older_than_2s,
       left(query, 45) AS last_query
FROM pg_stat_activity
WHERE state <> 'idle'
  AND pid <> pg_backend_pid()
  AND datname = current_database()
ORDER BY xact_start;

-- Lab 6: batches in autocommit mode.
CREATE TABLE jobs (id int PRIMARY KEY, done boolean NOT NULL DEFAULT false);
INSERT INTO jobs SELECT g FROM generate_series(1, 1000) AS g;
UPDATE jobs SET done = true WHERE id IN (SELECT id FROM jobs WHERE NOT done ORDER BY id LIMIT 400);
UPDATE jobs SET done = true WHERE id IN (SELECT id FROM jobs WHERE NOT done ORDER BY id LIMIT 400);
UPDATE jobs SET done = true WHERE id IN (SELECT id FROM jobs WHERE NOT done ORDER BY id LIMIT 400);
SELECT count(*) FILTER (WHERE done) AS done, count(*) FILTER (WHERE NOT done) AS left FROM jobs;
DROP TABLE jobs;

-- Lab 7: who blocks whom, and the emergency exit.
SELECT blocked.pid AS blocked_pid, blocked.state AS blocked_state,
       left(blocked.query, 40) AS blocked_query,
       blocker.pid AS blocker_pid, blocker.state AS blocker_state,
       left(blocker.query, 45) AS blocker_last_query
FROM pg_stat_activity AS blocked
CROSS JOIN LATERAL unnest(pg_blocking_pids(blocked.pid)) AS b(pid)
JOIN pg_stat_activity AS blocker ON blocker.pid = b.pid
WHERE blocked.datname = current_database();

-- Read the output, then end ONE chosen blocker. Replace 76124 with its blocker_pid.
-- pg_blocking_pids also lists soft blockers (waiters ahead in the queue); do not kill those.
SELECT pg_terminate_backend(pid) AS terminated
FROM pg_stat_activity
WHERE pid = 76124
  AND datname = current_database()
  AND state = 'idle in transaction';
