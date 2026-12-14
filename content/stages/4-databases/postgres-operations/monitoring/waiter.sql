\set ON_ERROR_STOP on
SET application_name = 'monitoring-waiter';
BEGIN;
SET LOCAL lock_timeout = '2min';
UPDATE monitoring_lab.accounts SET balance = balance + 5 WHERE id = 10;
ROLLBACK;
