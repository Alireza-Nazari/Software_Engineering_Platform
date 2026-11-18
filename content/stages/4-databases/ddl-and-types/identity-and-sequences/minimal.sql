CREATE TEMP TABLE ticket (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    subject text NOT NULL
);
INSERT INTO ticket (subject)
VALUES ('Printer offline') RETURNING id, subject;
INSERT INTO ticket (id, subject)
VALUES (DEFAULT, 'Cannot sign in') RETURNING id, subject;
