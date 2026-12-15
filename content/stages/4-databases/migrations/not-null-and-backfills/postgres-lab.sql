\set ON_ERROR_STOP on
-- PostgreSQL 16. Run in a new psql session against a disposable database.
-- Every table is session-local; no application table is changed.
-- Keep the output focused on results; unexpected errors still stop the run.
SET client_min_messages = error;
CREATE TEMP TABLE migration_orders (
    id bigint PRIMARY KEY,
    expedited boolean NOT NULL,
    note text NOT NULL DEFAULT ''
);
INSERT INTO migration_orders (id, expedited) VALUES
    (1, false), (2, true), (3, false), (4, true);

BEGIN;
SET LOCAL lock_timeout = '1s';
ALTER TABLE migration_orders ADD COLUMN delivery_tier text;
COMMIT;

-- A direct constraint fails while historical NULLs remain.
DO $$
BEGIN
    BEGIN
        ALTER TABLE migration_orders ALTER COLUMN delivery_tier SET NOT NULL;
        RAISE EXCEPTION 'SET NOT NULL accepted historical NULLs';
    EXCEPTION WHEN not_null_violation THEN
        NULL;
    END;
END;
$$;
SELECT 'direct NOT NULL rejected';

-- Simulate the deployed application: new inserts supply the new value.
-- Application updates must also repair a legacy NULL before the guard is added.
INSERT INTO migration_orders (id, expedited, delivery_tier)
VALUES (5, false, 'pickup');

BEGIN;
SET LOCAL lock_timeout = '1s';
ALTER TABLE migration_orders ADD CONSTRAINT delivery_tier_present
    CHECK (delivery_tier IS NOT NULL) NOT VALID;
COMMIT;

-- The catalog records that historical validation is still pending.
SELECT 'guard validated', convalidated FROM pg_constraint
WHERE conrelid = 'pg_temp.migration_orders'::regclass
  AND conname = 'delivery_tier_present';

-- These assertions fail the script if the expected errors do not occur.
DO $$
BEGIN
    BEGIN
        INSERT INTO migration_orders (id, expedited) VALUES (6, false);
        RAISE EXCEPTION 'guard accepted a NULL insert';
    EXCEPTION WHEN check_violation THEN
        NULL;
    END;
    BEGIN
        UPDATE migration_orders SET note = 'edited' WHERE id = 1;
        RAISE EXCEPTION 'guard accepted an unchanged legacy NULL';
    EXCEPTION WHEN check_violation THEN
        NULL;
    END;
    BEGIN
        ALTER TABLE migration_orders VALIDATE CONSTRAINT delivery_tier_present;
        RAISE EXCEPTION 'validation accepted historical NULLs';
    EXCEPTION WHEN check_violation THEN
        NULL;
    END;
END;
$$;
SELECT 'guard checks passed';

-- Three independent transactions, including a retry of the first batch.
BEGIN;
SET LOCAL lock_timeout = '1s';
SET LOCAL statement_timeout = '5s';
WITH changed AS (
    UPDATE migration_orders
    SET delivery_tier = CASE WHEN expedited THEN 'express' ELSE 'standard' END
    WHERE id > 0 AND id <= 2 AND delivery_tier IS NULL
    RETURNING id
)
SELECT 'first batch', count(*) FROM changed;
COMMIT;

BEGIN;
SET LOCAL lock_timeout = '1s';
SET LOCAL statement_timeout = '5s';
WITH changed AS (
    UPDATE migration_orders
    SET delivery_tier = CASE WHEN expedited THEN 'express' ELSE 'standard' END
    WHERE id > 0 AND id <= 2 AND delivery_tier IS NULL
    RETURNING id
)
SELECT 'retry', count(*) FROM changed;
COMMIT;

BEGIN;
SET LOCAL lock_timeout = '1s';
SET LOCAL statement_timeout = '5s';
WITH changed AS (
    UPDATE migration_orders
    SET delivery_tier = CASE WHEN expedited THEN 'express' ELSE 'standard' END
    WHERE id > 2 AND id <= 5 AND delivery_tier IS NULL
    RETURNING id
)
SELECT 'second batch', count(*) FROM changed;
COMMIT;

SELECT 'remaining NULLs', count(*) FROM migration_orders
WHERE delivery_tier IS NULL;

BEGIN;
SET LOCAL lock_timeout = '1s';
SET LOCAL statement_timeout = '30s';
ALTER TABLE migration_orders VALIDATE CONSTRAINT delivery_tier_present;
COMMIT;

SELECT 'guard validated', convalidated FROM pg_constraint
WHERE conrelid = 'pg_temp.migration_orders'::regclass
  AND conname = 'delivery_tier_present';

BEGIN;
SET LOCAL lock_timeout = '1s';
ALTER TABLE migration_orders ALTER COLUMN delivery_tier SET NOT NULL;
-- Keep the valid CHECK until SET NOT NULL has finished.
ALTER TABLE migration_orders DROP CONSTRAINT delivery_tier_present;
COMMIT;

DO $$
BEGIN
    IF NOT (SELECT attnotnull FROM pg_attribute
            WHERE attrelid = 'pg_temp.migration_orders'::regclass
              AND attname = 'delivery_tier') THEN
        RAISE EXCEPTION 'column is still nullable';
    END IF;
    IF EXISTS (SELECT 1 FROM migration_orders WHERE
               delivery_tier IS DISTINCT FROM CASE
                   WHEN id = 5 THEN 'pickup'
                   WHEN expedited THEN 'express' ELSE 'standard' END) THEN
        RAISE EXCEPTION 'backfill changed the meaning of an order';
    END IF;
    BEGIN
        INSERT INTO migration_orders (id, expedited, delivery_tier)
        VALUES (6, false, NULL);
        RAISE EXCEPTION 'NOT NULL accepted a NULL insert';
    EXCEPTION WHEN not_null_violation THEN
        NULL;
    END;
END;
$$;
SELECT 'final checks passed';

SELECT id, delivery_tier FROM migration_orders ORDER BY id;
SELECT 'column not null', attnotnull FROM pg_attribute
WHERE attrelid = 'pg_temp.migration_orders'::regclass
  AND attname = 'delivery_tier';

-- CHECK accepts unknown, so a list of permitted values does not reject NULL.
CREATE TEMP TABLE migration_value_check (
    delivery_tier text CHECK (delivery_tier IN ('standard', 'express'))
);
INSERT INTO migration_value_check VALUES (NULL);
SELECT 'value check allowed NULL', count(*) FROM migration_value_check
WHERE delivery_tier IS NULL;

-- Adding a constant default and later setting a default are different operations.
CREATE TEMP TABLE migration_defaults (id integer PRIMARY KEY);
INSERT INTO migration_defaults VALUES (1);
ALTER TABLE migration_defaults ADD COLUMN state text NOT NULL DEFAULT 'queued';
SELECT id, state FROM migration_defaults ORDER BY id;

ALTER TABLE migration_defaults ADD COLUMN label text;
ALTER TABLE migration_defaults ALTER COLUMN label SET DEFAULT 'new';
INSERT INTO migration_defaults (id) VALUES (2);
INSERT INTO migration_defaults (id, label) VALUES (3, NULL);
SELECT id, COALESCE(label, '<NULL>') FROM migration_defaults ORDER BY id;

-- DEFAULT can also be requested explicitly by an UPDATE.
UPDATE migration_defaults SET label = DEFAULT WHERE id = 1;
SELECT id, COALESCE(label, '<NULL>') FROM migration_defaults ORDER BY id;

-- EXPLAIN without ANALYZE does not execute this UPDATE. Its plan may vary.
EXPLAIN (COSTS OFF)
UPDATE migration_orders
SET delivery_tier = CASE WHEN expedited THEN 'express' ELSE 'standard' END
WHERE id > 0 AND id <= 2 AND delivery_tier IS NULL;
