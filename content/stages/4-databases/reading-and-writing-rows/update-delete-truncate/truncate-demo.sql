CREATE TEMP TABLE import_rows (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    label TEXT NOT NULL
);
INSERT INTO import_rows (label) VALUES ('first'), ('second');
TRUNCATE import_rows CONTINUE IDENTITY;
INSERT INTO import_rows (label) VALUES ('after continue');
SELECT id, label FROM import_rows ORDER BY id;

BEGIN;
TRUNCATE import_rows RESTART IDENTITY;
INSERT INTO import_rows (label) VALUES ('inside rehearsal');
SELECT id, label FROM import_rows ORDER BY id;
ROLLBACK;

SELECT id, label FROM import_rows ORDER BY id;
INSERT INTO import_rows (label) VALUES ('after rollback');
SELECT id, label FROM import_rows ORDER BY id;
