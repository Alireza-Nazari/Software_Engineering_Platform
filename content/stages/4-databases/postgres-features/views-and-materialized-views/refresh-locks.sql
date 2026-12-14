CREATE SCHEMA mv_lock;
SET search_path = mv_lock;
CREATE TABLE sale (id integer PRIMARY KEY, day date NOT NULL, amount numeric(8,2) NOT NULL);
INSERT INTO sale VALUES (1, '2026-01-01', 20.00), (2, '2026-01-02', 12.00);
CREATE MATERIALIZED VIEW daily_sales AS
  SELECT day, sum(amount) AS total FROM sale GROUP BY day;
CREATE UNIQUE INDEX daily_sales_day ON daily_sales (day);
CREATE TABLE probe (n serial, step text, node oid);
INSERT INTO probe (step, node) VALUES ('created', pg_relation_filenode('daily_sales'));

BEGIN;
REFRESH MATERIALIZED VIEW daily_sales;
SELECT 'plain refresh holds' AS step, mode FROM pg_locks
  WHERE relation = 'daily_sales'::regclass AND pid = pg_backend_pid() AND mode IN ('AccessExclusiveLock','ExclusiveLock') ORDER BY mode;
COMMIT;
INSERT INTO probe (step, node) VALUES ('after plain refresh', pg_relation_filenode('daily_sales'));

BEGIN;
REFRESH MATERIALIZED VIEW CONCURRENTLY daily_sales;
SELECT 'concurrent refresh holds' AS step, mode FROM pg_locks
  WHERE relation = 'daily_sales'::regclass AND pid = pg_backend_pid() AND mode IN ('AccessExclusiveLock','ExclusiveLock') ORDER BY mode;
COMMIT;
INSERT INTO probe (step, node) VALUES ('after concurrent refresh', pg_relation_filenode('daily_sales'));

SELECT step, CASE WHEN node = lag(node) OVER (ORDER BY n) THEN 'same file'
                  WHEN lag(node) OVER (ORDER BY n) IS NULL THEN 'start'
                  ELSE 'new file' END AS storage FROM probe ORDER BY n;
RESET search_path;
SET client_min_messages = warning;
DROP SCHEMA mv_lock CASCADE;
