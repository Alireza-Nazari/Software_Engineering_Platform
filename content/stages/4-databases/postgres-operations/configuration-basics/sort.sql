BEGIN;
SET LOCAL max_parallel_workers_per_gather = 0;
CREATE TEMP TABLE config_orders ON COMMIT DROP AS
SELECT n AS id, (n % 100) AS customer_id,
       repeat(md5(n::text), 4) AS payload
FROM generate_series(1, 6000) AS g(n);
ANALYZE config_orders;

SET LOCAL work_mem = '64kB';
EXPLAIN (ANALYZE, BUFFERS, TIMING OFF, SUMMARY OFF, COSTS OFF)
SELECT id, customer_id, payload FROM config_orders ORDER BY payload;

SET LOCAL work_mem = '8MB';
EXPLAIN (ANALYZE, BUFFERS, TIMING OFF, SUMMARY OFF, COSTS OFF)
SELECT id, customer_id, payload FROM config_orders ORDER BY payload;
ROLLBACK;
