CREATE TEMP TABLE delivery (
    sku TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    note TEXT,
    quantity INTEGER NOT NULL CHECK (quantity > 0)
);
\copy delivery (sku, label, note, quantity) FROM 'content/stages/4-databases/reading-and-writing-rows/insert-and-copy/delivery.csv' WITH (FORMAT csv, HEADER true)
SELECT sku, label, note, quantity FROM delivery ORDER BY sku;
