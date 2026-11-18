-- Companion verification for PostgreSQL 16 semantics of WHERE.
-- Requires a local PostgreSQL database; all example data is temporary.
-- Run from the repository root with the command in the lesson.
-- Verified on PostgreSQL 16.14. PostgreSQL 18 was not tested.
\pset format unaligned
\pset footer off

BEGIN;

CREATE TEMP TABLE products (
    id integer PRIMARY KEY,
    tenant_id integer NOT NULL,
    name text NOT NULL,
    category text NOT NULL,
    price_cents integer NOT NULL
) ON COMMIT DROP;

INSERT INTO products VALUES
    (1, 7, 'Blue mug', 'home', 1000),
    (2, 7, 'blue bowl', 'home', 2000),
    (3, 7, 'blue notebook', 'office', 1500),
    (4, 8, 'blue folder', 'office', 1200),
    (5, 7, 'blue vase', 'garden', 999),
    (6, 7, 'blue lamp', 'garden', 2001);

-- LIKE is case-sensitive here; ILIKE is not.
SELECT 'Blue' LIKE 'blue%' AS like_result, 'Blue' ILIKE 'blue%' AS ilike_result;

-- BETWEEN includes both endpoints.
SELECT id, price_cents FROM products
WHERE price_cents BETWEEN 1000 AND 2000 ORDER BY id;

-- NOT IN with a NULL in the list never gives true.
SELECT count(*) AS rows_with_plain_not_in
FROM products WHERE category NOT IN ('home');
SELECT count(*) AS rows_with_null_in_list
FROM products WHERE category NOT IN ('home', NULL);

-- Without parentheses, the office branch bypasses the tenant check.
SELECT id FROM products
WHERE tenant_id = 7 AND category = 'home' OR category = 'office' ORDER BY id;
SELECT id FROM products
WHERE tenant_id = 7 AND (category = 'home' OR category = 'office') ORDER BY id;

ROLLBACK;
