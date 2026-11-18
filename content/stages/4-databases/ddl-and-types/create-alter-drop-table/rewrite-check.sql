BEGIN;
CREATE SCHEMA ddl_under;
CREATE TABLE ddl_under.task (id integer PRIMARY KEY, title text NOT NULL, priority text);
INSERT INTO ddl_under.task VALUES (1, 'Read SQL', '3'), (2, 'Practice', '4');
CREATE VIEW ddl_under.task_titles AS SELECT title FROM ddl_under.task;
CREATE TEMP TABLE steps (n serial, step text, node oid);
INSERT INTO steps (step, node) VALUES ('baseline', pg_relation_filenode('ddl_under.task'));
ALTER TABLE ddl_under.task ADD COLUMN status text DEFAULT 'open';
INSERT INTO steps (step, node) VALUES ('ADD COLUMN DEFAULT ''open''', pg_relation_filenode('ddl_under.task'));
ALTER TABLE ddl_under.task ADD COLUMN stamp timestamptz DEFAULT clock_timestamp();
INSERT INTO steps (step, node) VALUES ('ADD COLUMN DEFAULT clock_timestamp()', pg_relation_filenode('ddl_under.task'));
ALTER TABLE ddl_under.task ALTER COLUMN priority TYPE integer USING priority::integer;
INSERT INTO steps (step, node) VALUES ('ALTER COLUMN priority TYPE integer', pg_relation_filenode('ddl_under.task'));
SELECT step,
       CASE WHEN lag(node) OVER (ORDER BY n) IS NULL THEN 'start'
            WHEN node = lag(node) OVER (ORDER BY n) THEN 'same file'
            ELSE 'new file (rewrite)' END AS storage
FROM steps ORDER BY n;
SELECT r.ev_class::regclass AS dependent_view, d.refobjid::regclass AS depends_on
FROM pg_depend d JOIN pg_rewrite r ON r.oid = d.objid
WHERE d.refobjid = 'ddl_under.task'::regclass AND r.ev_class <> d.refobjid
GROUP BY 1, 2;
ROLLBACK;
