CREATE TEMP TABLE stock (
    sku TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0)
);
-- Buggy: the file's header is label,sku,quantity, but the list says sku,label,quantity.
COPY stock (sku, label, quantity) FROM STDIN WITH (FORMAT csv, HEADER true);
label,sku,quantity
Pencil,P01,12
\.
SELECT 'buggy' AS run, sku, label, quantity FROM stock;
TRUNCATE stock;
-- Fixed: the list follows the file's order, and HEADER MATCH checks the names.
COPY stock (label, sku, quantity) FROM STDIN WITH (FORMAT csv, HEADER MATCH);
label,sku,quantity
Pencil,P01,12
\.
SELECT 'fixed' AS run, sku, label, quantity FROM stock;
