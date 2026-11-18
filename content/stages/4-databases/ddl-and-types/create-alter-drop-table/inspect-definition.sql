BEGIN;
CREATE SCHEMA ddl_inspect;
CREATE TABLE ddl_inspect.task (id integer PRIMARY KEY);
SET LOCAL client_min_messages = warning;
CREATE TABLE IF NOT EXISTS ddl_inspect.task (id integer PRIMARY KEY, title text);
SELECT column_name FROM information_schema.columns
WHERE table_schema = 'ddl_inspect' AND table_name = 'task'
ORDER BY ordinal_position;
ALTER TABLE ddl_inspect.task ADD COLUMN title text;
SELECT column_name FROM information_schema.columns
WHERE table_schema = 'ddl_inspect' AND table_name = 'task'
ORDER BY ordinal_position;
ROLLBACK;
