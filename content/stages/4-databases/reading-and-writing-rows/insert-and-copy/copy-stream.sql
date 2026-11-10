BEGIN;
CREATE TEMP TABLE delivery (
    sku TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    note TEXT,
    quantity INTEGER NOT NULL CHECK (quantity > 0)
);
COPY delivery (sku, label, note, quantity)
FROM STDIN WITH (FORMAT csv, HEADER true);
sku,label,note,quantity
P01,"Pencil, blue","",12
P02,"Ruler ""short""",,6
\.
COMMIT;
SELECT sku, label, note, quantity FROM delivery ORDER BY sku;
