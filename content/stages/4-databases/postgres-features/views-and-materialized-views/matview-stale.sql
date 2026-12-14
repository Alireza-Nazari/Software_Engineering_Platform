BEGIN;
CREATE SCHEMA mv_basic;
SET LOCAL search_path = mv_basic;
CREATE TABLE sale (id integer PRIMARY KEY, day date NOT NULL, amount numeric(8,2) NOT NULL);
INSERT INTO sale VALUES (1, '2026-01-01', 20.00), (2, '2026-01-01', 5.50), (3, '2026-01-02', 12.00);
CREATE MATERIALIZED VIEW daily_sales AS
  SELECT day, sum(amount) AS total, count(*) AS n FROM sale GROUP BY day;
SELECT * FROM daily_sales ORDER BY day;
INSERT INTO sale VALUES (4, '2026-01-02', 8.00);
SELECT 'live query' AS source, day, sum(amount) AS total FROM sale GROUP BY day ORDER BY day;
SELECT 'materialized view' AS source, day, total FROM daily_sales ORDER BY day;
REFRESH MATERIALIZED VIEW daily_sales;
SELECT 'after refresh' AS source, day, total FROM daily_sales ORDER BY day;
ROLLBACK;
