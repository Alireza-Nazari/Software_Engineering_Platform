\set AUTOCOMMIT on
\set ON_ERROR_STOP on
\set VERBOSITY terse
CREATE TEMP TABLE stock_batch (
    sku TEXT PRIMARY KEY,
    quantity INTEGER NOT NULL CONSTRAINT positive_quantity CHECK (quantity > 0)
);

\echo Three autocommitted inserts
INSERT INTO stock_batch (sku, quantity) VALUES ('P01', 12);
INSERT INTO stock_batch (sku, quantity) VALUES ('P02', 6);
\set ON_ERROR_STOP off
INSERT INTO stock_batch (sku, quantity) VALUES ('P03', -1);
\set ON_ERROR_STOP on
SELECT 'autocommit' AS mode, count(*) AS rows_kept FROM stock_batch;
SELECT sku, quantity FROM stock_batch ORDER BY sku;
TRUNCATE stock_batch;

\echo The same three inserts in one transaction
BEGIN;
INSERT INTO stock_batch (sku, quantity) VALUES ('P01', 12);
INSERT INTO stock_batch (sku, quantity) VALUES ('P02', 6);
\set ON_ERROR_STOP off
INSERT INTO stock_batch (sku, quantity) VALUES ('P03', -1);
\set ON_ERROR_STOP on
ROLLBACK;
SELECT 'transaction' AS mode, count(*) AS rows_kept FROM stock_batch;

\echo One multi-row insert
\set ON_ERROR_STOP off
INSERT INTO stock_batch (sku, quantity) VALUES ('P01', 12), ('P02', 6), ('P03', -1);
\set ON_ERROR_STOP on
SELECT 'multi-row' AS mode, count(*) AS rows_kept FROM stock_batch;
