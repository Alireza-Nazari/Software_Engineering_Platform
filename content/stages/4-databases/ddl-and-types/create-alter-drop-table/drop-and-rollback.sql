BEGIN;
CREATE SCHEMA ddl_remove;
CREATE TABLE ddl_remove.task (id integer PRIMARY KEY, title text);
INSERT INTO ddl_remove.task VALUES (1, 'Keep this fact');
CREATE VIEW ddl_remove.task_titles AS SELECT title FROM ddl_remove.task;
SAVEPOINT before_removal;
SET LOCAL client_min_messages = warning;
DROP TABLE ddl_remove.task CASCADE;
SELECT COUNT(*) AS remaining_objects FROM information_schema.tables
WHERE table_schema = 'ddl_remove' AND table_name IN ('task', 'task_titles');
ROLLBACK TO SAVEPOINT before_removal;
SELECT title FROM ddl_remove.task_titles;
ROLLBACK;
