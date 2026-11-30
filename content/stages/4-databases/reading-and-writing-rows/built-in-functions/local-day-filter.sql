SET TIME ZONE 'UTC';
CREATE TEMP TABLE day_orders (
    id integer PRIMARY KEY,
    placed_at timestamptz NOT NULL
);
INSERT INTO day_orders VALUES
    (1, '2024-12-30 23:59:00+00'),
    (2, '2025-01-01 00:30:00+00'),
    (3, '2025-01-01 07:59:59+00'),
    (4, '2025-01-01 08:00:00+00');

SELECT TIMESTAMP '2024-12-31 00:00' AT TIME ZONE 'America/Los_Angeles' AS day_start,
       TIMESTAMP '2025-01-01 00:00' AT TIME ZONE 'America/Los_Angeles' AS day_end;

SELECT id, placed_at
FROM day_orders
WHERE placed_at >= TIMESTAMP '2024-12-31 00:00' AT TIME ZONE 'America/Los_Angeles'
  AND placed_at <  TIMESTAMP '2025-01-01 00:00' AT TIME ZONE 'America/Los_Angeles'
ORDER BY id;
