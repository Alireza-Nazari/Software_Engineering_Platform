BEGIN;
CREATE SCHEMA vw_basic;
SET LOCAL search_path = vw_basic;
CREATE TABLE customer (id integer PRIMARY KEY, name text NOT NULL, country text NOT NULL);
CREATE TABLE sale (id integer PRIMARY KEY, customer_id integer NOT NULL REFERENCES customer, amount numeric(8,2) NOT NULL);
INSERT INTO customer VALUES (1, 'Ana', 'PT'), (2, 'Ben', 'US');
INSERT INTO sale VALUES (1, 1, 20.00), (2, 1, 5.50), (3, 2, 12.00);
CREATE VIEW customer_total AS
  SELECT c.id, c.name, sum(s.amount) AS total
  FROM customer c JOIN sale s ON s.customer_id = c.id
  GROUP BY c.id, c.name;
SELECT * FROM customer_total ORDER BY id;
INSERT INTO sale VALUES (4, 2, 8.00);
SELECT * FROM customer_total ORDER BY id;
SELECT pg_get_viewdef('customer_total'::regclass, true);
SELECT count(*) AS rows_stored_in_view FROM pg_class WHERE relname = 'customer_total' AND relkind = 'v' AND relpages > 0;
ROLLBACK;
