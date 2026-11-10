SET TIME ZONE 'UTC';
CREATE TEMP TABLE export_orders (
    id integer PRIMARY KEY,
    display_name text,
    placed_at timestamptz,
    amount numeric
);
INSERT INTO export_orders VALUES
    (1, '  Ada  ', '2025-01-01 00:30:00+00', 12.345),
    (2, NULL, '2025-01-01 10:00:00+00', 8.2);

SELECT id,
       COALESCE(NULLIF(trim(display_name), ''), '(unnamed)') AS label,
       CAST(placed_at AT TIME ZONE 'America/Los_Angeles' AS date) AS local_day,
       round(amount, 2) AS displayed_amount
FROM export_orders
ORDER BY id;

SELECT id, length(display_name) AS stored_characters, amount AS stored_amount
FROM export_orders
ORDER BY id;
