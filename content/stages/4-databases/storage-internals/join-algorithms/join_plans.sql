-- Verified on PostgreSQL 16.14: run the whole file in one session.
-- Temporary tables and local settings disappear at ROLLBACK.
BEGIN;
CREATE TEMP TABLE join_customers (id integer PRIMARY KEY, name text NOT NULL);
CREATE TEMP TABLE join_orders (id integer PRIMARY KEY, customer_id integer NOT NULL REFERENCES join_customers(id));
INSERT INTO join_customers VALUES (1, 'Ada'), (2, 'Ben');
INSERT INTO join_orders VALUES (101, 1), (102, 2), (103, 1);
ANALYZE join_customers;
ANALYZE join_orders;

-- These switches isolate alternatives for teaching, not production tuning.
SET LOCAL enable_nestloop = on;
SET LOCAL enable_hashjoin = off;
SET LOCAL enable_mergejoin = off;
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF, TIMING OFF, SUMMARY OFF) SELECT o.id, c.name FROM join_orders o JOIN join_customers c ON c.id = o.customer_id;

SET LOCAL enable_hashjoin = on;
SET LOCAL enable_nestloop = off;
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF, TIMING OFF, SUMMARY OFF) SELECT o.id, c.name FROM join_orders o JOIN join_customers c ON c.id = o.customer_id;

SET LOCAL enable_hashjoin = off;
SET LOCAL enable_mergejoin = on;
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF, TIMING OFF, SUMMARY OFF) SELECT o.id, c.name FROM join_orders o JOIN join_customers c ON c.id = o.customer_id;

-- Enable all three join methods before measuring the same small query.
SET LOCAL enable_hashjoin = on;
SET LOCAL enable_nestloop = on;
EXPLAIN (ANALYZE, BUFFERS, TIMING OFF, SUMMARY OFF) SELECT o.id, c.name FROM join_orders o JOIN join_customers c ON c.id = o.customer_id;
SELECT o.id, c.name FROM join_orders o JOIN join_customers c ON c.id = o.customer_id ORDER BY o.id;
ROLLBACK;
