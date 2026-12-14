\set ON_ERROR_STOP on
SET application_name = 'monitoring-holder';
BEGIN;
UPDATE monitoring_lab.accounts SET balance = balance + 1 WHERE id = 10;
\prompt 'Keep this open. After inspecting the waiter, press Enter to roll back: ' resume
ROLLBACK;
