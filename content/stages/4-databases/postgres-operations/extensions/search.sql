BEGIN;
CREATE SCHEMA extension_demo;
CREATE EXTENSION pg_trgm WITH SCHEMA extension_demo VERSION '1.6';
SET LOCAL search_path = pg_catalog;

SELECT to_regprocedure('similarity(text,text)') IS NULL AS hidden_by_path;
SELECT extension_demo.similarity('postgres', 'postgres') AS qualified_call;

SET LOCAL search_path = pg_catalog, extension_demo;
CREATE TEMP TABLE demo_titles (id integer PRIMARY KEY, title text NOT NULL);
INSERT INTO demo_titles VALUES
    (1, 'postgres'), (2, 'postgre'), (3, 'postal'), (4, 'gardening');
CREATE INDEX demo_titles_trgm ON demo_titles
USING gin (title extension_demo.gin_trgm_ops);
ANALYZE demo_titles;
SET LOCAL pg_trgm.similarity_threshold = 0.3;

SELECT title, round(similarity(title, 'postgre')::numeric, 3) AS score
FROM demo_titles
WHERE title % 'postgre'
ORDER BY score DESC, title;

EXPLAIN (COSTS OFF)
SELECT title FROM demo_titles WHERE title % 'postgre';
ROLLBACK;
