CREATE TEMP TABLE ticket (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    subject text NOT NULL
);
EXPLAIN (COSTS OFF)
INSERT INTO ticket (subject) VALUES ('Planned');
INSERT INTO ticket (subject) VALUES ('Executed') RETURNING id;
