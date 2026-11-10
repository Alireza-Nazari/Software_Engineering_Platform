CREATE TEMP TABLE catalog (
    sku text,
    stock integer,
    unit_price numeric(7,2),
    available boolean
);
INSERT INTO catalog VALUES ('00127', 12, 19.95, TRUE);
SELECT sku, stock, unit_price, available FROM catalog;
