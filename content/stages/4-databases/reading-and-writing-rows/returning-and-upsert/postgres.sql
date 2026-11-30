-- PostgreSQL 16. All tables live only for this connection.
CREATE TEMP TABLE products (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sku TEXT NOT NULL UNIQUE,
    qty INTEGER NOT NULL DEFAULT 0
);
INSERT INTO products (sku) VALUES ('bolt')
RETURNING id, sku, qty;

CREATE TEMP TABLE inventory (
    sku TEXT PRIMARY KEY,
    qty INTEGER NOT NULL CHECK (qty >= 0)
);
INSERT INTO inventory VALUES ('bolt', 6);

-- EXPLAIN without ANALYZE does not perform the proposed write.
EXPLAIN (COSTS OFF)
INSERT INTO inventory VALUES ('bolt', 3)
ON CONFLICT (sku) DO UPDATE
SET qty = inventory.qty + excluded.qty
RETURNING sku, qty;

INSERT INTO inventory VALUES ('bolt', 3)
ON CONFLICT (sku) DO UPDATE
SET qty = inventory.qty + excluded.qty
RETURNING sku, qty;

INSERT INTO inventory VALUES ('bolt', 99)
ON CONFLICT (sku) DO NOTHING
RETURNING sku, qty;

SELECT sku, qty FROM inventory ORDER BY sku;

-- Generated IDs and conflicts: a skipped or updating upsert still consumes an identity value.
CREATE TEMP TABLE items (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sku TEXT NOT NULL UNIQUE,
    qty INTEGER NOT NULL
);
INSERT INTO items (sku, qty) VALUES ('bolt', 6)
RETURNING id, sku, qty;
INSERT INTO items (sku, qty) VALUES ('bolt', 3)
ON CONFLICT (sku) DO NOTHING
RETURNING id, sku, qty;
INSERT INTO items (sku, qty) VALUES ('nut', 4)
RETURNING id, sku, qty;
