-- CQL for cqlsh, not relational SQL. Use an existing disposable Cassandra 5.0 server.
-- RF=1 is for the single-node lab only; adjust datacenter1 to the actual name.
-- Runtime verified: false (2026-12-16: cqlsh absent; no listener on 127.0.0.1:9042).
-- Start with a fresh academy_cassandra_model keyspace; IF NOT EXISTS does not reset data.
SHOW VERSION;
CREATE KEYSPACE IF NOT EXISTS academy_cassandra_model
WITH replication = {'class': 'NetworkTopologyStrategy', 'datacenter1': 1};
USE academy_cassandra_model;

CREATE TABLE IF NOT EXISTS events_by_user_day (
    user_id text,
    day date,
    occurred_at timestamp,
    event_id text,
    kind text,
    PRIMARY KEY ((user_id, day), occurred_at, event_id)
) WITH CLUSTERING ORDER BY (occurred_at DESC, event_id DESC);

CREATE TABLE IF NOT EXISTS events_by_id (
    event_id text PRIMARY KEY,
    user_id text,
    day date,
    occurred_at timestamp,
    kind text
);

CONSISTENCY ONE;
INSERT INTO events_by_user_day
    (user_id, day, occurred_at, event_id, kind)
VALUES ('mina', '2026-12-16', '2026-12-16T10:00:00Z', 'e1', 'login');
INSERT INTO events_by_user_day
    (user_id, day, occurred_at, event_id, kind)
VALUES ('mina', '2026-12-16', '2026-12-16T10:00:00Z', 'e2', 'purchase');
INSERT INTO events_by_user_day
    (user_id, day, occurred_at, event_id, kind)
VALUES ('mina', '2026-12-16', '2026-12-16T10:00:00Z', 'e1', 'login');

SELECT event_id, kind FROM events_by_user_day
WHERE user_id = 'mina' AND day = '2026-12-16'
  AND occurred_at >= '2026-12-16T00:00:00Z'
  AND occurred_at < '2026-12-17T00:00:00Z'
LIMIT 20;

INSERT INTO events_by_id (event_id, user_id, day, occurred_at, kind)
VALUES ('e2', 'mina', '2026-12-16', '2026-12-16T10:00:00Z', 'purchase');

SELECT user_id, kind FROM events_by_id WHERE event_id = 'e2';
