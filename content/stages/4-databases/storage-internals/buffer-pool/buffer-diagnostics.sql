BEGIN;
SHOW shared_buffers;
SHOW block_size;
SHOW work_mem;
CREATE TABLE buffer_pool_lesson_demo AS
SELECT n AS id, repeat('x', 100) AS payload
FROM generate_series(1, 1000) AS g(n);
ANALYZE buffer_pool_lesson_demo;
EXPLAIN (ANALYZE, BUFFERS, TIMING OFF, SUMMARY OFF, COSTS OFF)
SELECT sum(id) FROM buffer_pool_lesson_demo;
EXPLAIN (ANALYZE, BUFFERS, TIMING OFF, SUMMARY OFF, COSTS OFF)
SELECT sum(id) FROM buffer_pool_lesson_demo;
ROLLBACK;
