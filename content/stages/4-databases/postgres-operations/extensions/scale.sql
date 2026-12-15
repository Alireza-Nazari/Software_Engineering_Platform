BEGIN;
CREATE SCHEMA extension_demo;
CREATE EXTENSION pg_trgm WITH SCHEMA extension_demo VERSION '1.6';
SET LOCAL search_path = pg_catalog, extension_demo;
SET LOCAL pg_trgm.similarity_threshold = 0.3;
CREATE TEMP TABLE demo_titles (title text NOT NULL);
-- Hexadecimal filler cannot share the query's letter trigrams.
INSERT INTO demo_titles SELECT md5(i::text) FROM generate_series(1, 10000) AS i;
INSERT INTO demo_titles VALUES ('postgre'), ('postgres'), ('postal');
CREATE INDEX demo_titles_trgm ON demo_titles
USING gin (title extension_demo.gin_trgm_ops);
ANALYZE demo_titles;

EXPLAIN (COSTS OFF)
SELECT title FROM demo_titles WHERE title % 'postgre';
ROLLBACK;
