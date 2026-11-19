CREATE TEMP TABLE stock (
    sku TEXT PRIMARY KEY,
    label TEXT NOT NULL
);
EXPLAIN (COSTS OFF)
INSERT INTO stock (sku, label) VALUES ('P01', 'Pencil'), ('P02', 'Ruler');
SELECT count(*) AS rows_after_explain FROM stock;
