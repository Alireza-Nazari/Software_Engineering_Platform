EXPLAIN (VERBOSE, COSTS OFF)
SELECT n, n * n AS square
FROM generate_series(2, 8, 3) AS series(n)
ORDER BY n;
