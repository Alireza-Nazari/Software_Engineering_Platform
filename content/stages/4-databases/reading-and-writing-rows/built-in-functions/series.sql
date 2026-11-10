SELECT n, n * n AS square
FROM generate_series(2, 8, 3) AS series(n)
ORDER BY n;

SELECT n
FROM generate_series(5, 1, -2) AS series(n)
ORDER BY n DESC;

SELECT slot
FROM generate_series(TIMESTAMP '2025-01-01 09:00:00',
                     TIMESTAMP '2025-01-01 11:00:00',
                     INTERVAL '1 hour') AS series(slot)
ORDER BY slot;

SELECT DATE '2025-01-30' + n AS day
FROM generate_series(0, 3) AS series(n)
ORDER BY day;
