\set ON_ERROR_STOP on
BEGIN;
CREATE ROLE mt_red_reader NOLOGIN;
CREATE SCHEMA mt_red;
CREATE SCHEMA mt_blue;
CREATE TABLE mt_red.projects (project_id integer PRIMARY KEY, title text NOT NULL);
CREATE TABLE mt_blue.projects (project_id integer PRIMARY KEY, title text NOT NULL);
INSERT INTO mt_red.projects VALUES (7, 'Red launch');
INSERT INTO mt_blue.projects VALUES (7, 'Blue budget');
GRANT USAGE ON SCHEMA mt_red TO mt_red_reader;
GRANT SELECT ON mt_red.projects TO mt_red_reader;
SET LOCAL ROLE mt_red_reader;
SET LOCAL search_path = pg_catalog, mt_red;
SELECT title FROM projects WHERE project_id = 7;
DO $$
BEGIN
    PERFORM title FROM mt_blue.projects WHERE project_id = 7;
    RAISE EXCEPTION 'isolation failed';
EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'Blue access rejected';
END;
$$;
ROLLBACK;
