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

EXPLAIN (COSTS OFF)
SELECT id, priority FROM ticket
ORDER BY priority DESC NULLS LAST, id ASC
LIMIT 2;
