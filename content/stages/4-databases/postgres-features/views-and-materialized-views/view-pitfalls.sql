BEGIN;
CREATE SCHEMA vw_pit;
SET LOCAL search_path = vw_pit;
CREATE TABLE account (id integer PRIMARY KEY, email text NOT NULL);
INSERT INTO account VALUES (1, 'ana@example.com');
CREATE VIEW account_all AS SELECT * FROM account;
ALTER TABLE account ADD COLUMN plan text DEFAULT 'free';
SELECT column_name FROM information_schema.columns
  WHERE table_schema = 'vw_pit' AND table_name = 'account_all' ORDER BY ordinal_position;
SAVEPOINT try_drop;
ALTER TABLE account DROP COLUMN email;
ROLLBACK TO SAVEPOINT try_drop;
CREATE OR REPLACE VIEW account_all AS SELECT * FROM account;
SELECT column_name FROM information_schema.columns
  WHERE table_schema = 'vw_pit' AND table_name = 'account_all' ORDER BY ordinal_position;
SAVEPOINT try_drop2;
DROP TABLE account;
ROLLBACK TO SAVEPOINT try_drop2;
CREATE VIEW account_email AS SELECT id, email FROM account;
UPDATE account_email SET email = 'ana@new.example' WHERE id = 1;
SELECT email FROM account WHERE id = 1;
ROLLBACK;
