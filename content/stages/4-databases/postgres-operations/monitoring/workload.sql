\set ON_ERROR_STOP on
SELECT balance FROM monitoring_lab.accounts WHERE id = 10;
SELECT balance FROM monitoring_lab.accounts WHERE id = 20;
SELECT balance FROM monitoring_lab.accounts WHERE id = 30;
EXPLAIN (COSTS OFF)
SELECT sum(balance) FROM monitoring_lab.accounts;
