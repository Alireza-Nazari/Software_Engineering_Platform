-- Checked on PostgreSQL 18.6 (PGlite 0.5.16).
-- Run in a fresh PostgreSQL session; all tables are session-local.
CREATE TEMP TABLE ticket (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL,
  priority INTEGER,
  updated_min INTEGER
);
INSERT INTO ticket VALUES
  (11, 1, 2, 10), (12, 1, 3, 20), (13, 2, 3, 20),
  (14, 2, 1, NULL), (15, 1, 3, 20), (16, 3, NULL, 30);

SELECT DISTINCT ON (customer_id)
  customer_id, id, priority, updated_min
FROM ticket
ORDER BY customer_id, updated_min DESC NULLS LAST, id DESC;

SELECT customer_id, id, updated_min
FROM (
  SELECT DISTINCT ON (customer_id) customer_id, id, updated_min
  FROM ticket
  ORDER BY customer_id, updated_min DESC NULLS LAST, id DESC
) AS latest
ORDER BY updated_min DESC NULLS LAST, id DESC
LIMIT 2;

EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF)
SELECT id, priority FROM ticket
ORDER BY priority DESC NULLS LAST, id ASC
LIMIT 2;

-- Same row order as LIMIT 2 OFFSET 1, using SQL-standard spelling.
SELECT id FROM ticket ORDER BY id
OFFSET 1 ROWS FETCH FIRST 2 ROWS ONLY;

-- All three priority-3 rows tie; their internal order is unspecified.
SELECT id, priority FROM ticket
ORDER BY priority DESC NULLS LAST
FETCH FIRST 2 ROWS WITH TIES;

-- PostgreSQL defaults NULL to the front for DESC.
SELECT id, priority FROM ticket ORDER BY priority DESC, id ASC;
SELECT id, priority FROM ticket ORDER BY priority DESC NULLS LAST, id ASC;

-- Wrong: the early limit removes other customers and customer 1's best ticket.
SELECT customer_id, id, updated_min
FROM (
  SELECT DISTINCT ON (customer_id) customer_id, id, updated_min
  FROM (SELECT * FROM ticket ORDER BY id LIMIT 2) AS first_tickets
  ORDER BY customer_id, updated_min DESC NULLS LAST, id DESC
) AS latest
ORDER BY updated_min DESC NULLS LAST, id DESC
LIMIT 2;

-- Run this error example separately so it does not interrupt this file:
-- SELECT DISTINCT customer_id FROM ticket ORDER BY updated_min;
-- ERROR:  for SELECT DISTINCT, ORDER BY expressions must appear in select list
