-- Companion verification for PostgreSQL 18 semantics.
-- Requires a local PostgreSQL database; all example data is temporary.
-- Run from the repository root with the command in the lesson.
-- Verified on PostgreSQL 16.14; the rules checked also hold in PostgreSQL 18.
\pset format unaligned
\pset footer off

BEGIN;

CREATE TEMP TABLE order_lines (
    line_id integer PRIMARY KEY,
    sku text,
    quantity integer,
    unit_cents integer,
    internal_note text
) ON COMMIT DROP;

INSERT INTO order_lines VALUES
    (1, 'Tea', 2, 350, 'Check supplier invoice'),
    (2, 'Mug', 1, 900, 'Packaging review'),
    (3, 'Tea', 2, 350, 'Separate line');

SELECT 2 * 350 AS total_cents;
SELECT 'Tea' AS "Item label";
SELECT 1 AS MixedCase, 2 AS "MixedCase";

SELECT ol.sku AS item,
       ol.quantity AS units,
       ol.quantity * ol.unit_cents AS total_cents
FROM order_lines AS ol
ORDER BY ol.line_id;

-- Missing comma: one column labeled quantity, containing item text.
SELECT sku quantity FROM order_lines ORDER BY line_id;
SELECT sku, quantity FROM order_lines ORDER BY line_id;

SELECT ol.quantity * ol.unit_cents AS gross_cents,
       (ol.quantity * ol.unit_cents) - 50 AS due_cents
FROM order_lines AS ol
ORDER BY ol.line_id;

-- A standalone output label can be a sort key.
SELECT ol.quantity * ol.unit_cents AS total_cents
FROM order_lines AS ol
ORDER BY total_cents, ol.line_id;

CREATE TEMP TABLE collision (
    quantity integer,
    unit_cents integer,
    gross_cents integer
) ON COMMIT DROP;
INSERT INTO collision VALUES (2, 350, 999);

SELECT quantity * unit_cents AS gross_cents,
       gross_cents - 50 AS due_cents
FROM collision;

-- These assertions exercise PostgreSQL's name-resolution rules.
-- Expected errors are caught so ON_ERROR_STOP still detects a failed check.
DO $checks$
DECLARE
    gross integer;
    due integer;
BEGIN
    SELECT quantity * unit_cents, gross_cents - 50 INTO gross, due
    FROM collision;
    IF gross IS DISTINCT FROM 700 OR due IS DISTINCT FROM 949 THEN
        RAISE EXCEPTION 'Input-column collision check failed';
    END IF;

    BEGIN
        PERFORM 4 AS new_output_name, new_output_name + 1;
        RAISE EXCEPTION 'A neighboring output alias was unexpectedly visible';
    EXCEPTION WHEN undefined_column THEN
        RAISE NOTICE 'PASS: sibling output alias is not an input';
    END;

    BEGIN
        PERFORM order_lines.sku FROM order_lines AS ol;
        RAISE EXCEPTION 'Original table qualifier was unexpectedly visible';
    EXCEPTION WHEN undefined_table THEN
        RAISE NOTICE 'PASS: table alias replaces original qualifier';
    END;

    BEGIN
        PERFORM quantity * unit_cents AS calculated_total
        FROM order_lines WHERE calculated_total > 500;
        RAISE EXCEPTION 'Output alias was unexpectedly visible to WHERE';
    EXCEPTION WHEN undefined_column THEN
        RAISE NOTICE 'PASS: WHERE cannot read the output alias';
    END;

    IF (SELECT count(*) FROM order_lines) <> 3
       OR (SELECT unit_cents FROM order_lines WHERE line_id = 1) <> 350 THEN
        RAISE EXCEPTION 'Read queries changed the stored sample';
    END IF;
    RAISE NOTICE 'PASS: stored rows remain unchanged';
END
$checks$;

ROLLBACK;
