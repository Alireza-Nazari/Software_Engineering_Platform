CREATE TEMP TABLE ticket (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    subject text NOT NULL
);
INSERT INTO ticket (subject) VALUES ('First') RETURNING id;
BEGIN;
INSERT INTO ticket (subject) VALUES ('Abandoned') RETURNING id;
ROLLBACK;
INSERT INTO ticket (subject) VALUES ('Third') RETURNING id;
SELECT id, subject FROM ticket ORDER BY id;
