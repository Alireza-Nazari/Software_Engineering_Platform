BEGIN;
CREATE SCHEMA ddl_evolve;
CREATE TABLE ddl_evolve.task (
    id integer PRIMARY KEY,
    title text NOT NULL,
    priority text
);
INSERT INTO ddl_evolve.task VALUES (1, 'Read SQL', '3');
ALTER TABLE ddl_evolve.task ADD COLUMN status text DEFAULT 'open';
ALTER TABLE ddl_evolve.task ALTER COLUMN status SET DEFAULT 'queued';
INSERT INTO ddl_evolve.task (id, title, priority) VALUES (2, 'Practice', '4');
ALTER TABLE ddl_evolve.task RENAME COLUMN title TO summary;
ALTER TABLE ddl_evolve.task ALTER COLUMN priority TYPE integer
    USING priority::integer;
SELECT id, summary, priority, status FROM ddl_evolve.task ORDER BY id;
ALTER TABLE ddl_evolve.task DROP COLUMN priority;
SELECT id, summary, status FROM ddl_evolve.task ORDER BY id;
ROLLBACK;
