BEGIN;
CREATE SCHEMA mv_conc;
SET LOCAL search_path = mv_conc;
CREATE TABLE sale (id integer PRIMARY KEY, day date NOT NULL, amount numeric(8,2) NOT NULL);
INSERT INTO sale VALUES (1, '2026-01-01', 20.00), (2, '2026-01-02', 12.00);
CREATE MATERIALIZED VIEW daily_sales AS
  SELECT day, sum(amount) AS total FROM sale GROUP BY day;
SAVEPOINT try_it;
REFRESH MATERIALIZED VIEW CONCURRENTLY daily_sales;
ROLLBACK TO SAVEPOINT try_it;
CREATE UNIQUE INDEX daily_sales_day ON daily_sales (day);
INSERT INTO sale VALUES (3, '2026-01-02', 8.00);
REFRESH MATERIALIZED VIEW CONCURRENTLY daily_sales;
SELECT day, total FROM daily_sales ORDER BY day;
ROLLBACK;
