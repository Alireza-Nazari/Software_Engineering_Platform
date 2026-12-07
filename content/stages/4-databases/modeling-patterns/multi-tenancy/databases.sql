\set ON_ERROR_STOP on
CREATE DATABASE mt_red_demo;
CREATE DATABASE mt_blue_demo;
\connect mt_red_demo
CREATE TABLE projects (project_id integer PRIMARY KEY, title text NOT NULL);
INSERT INTO projects VALUES (7, 'Red launch');
SELECT current_database(), title FROM projects WHERE project_id = 7;
\connect mt_blue_demo
CREATE TABLE projects (project_id integer PRIMARY KEY, title text NOT NULL);
INSERT INTO projects VALUES (7, 'Blue budget');
SELECT current_database(), title FROM projects WHERE project_id = 7;
\connect postgres
DROP DATABASE mt_red_demo;
DROP DATABASE mt_blue_demo;
