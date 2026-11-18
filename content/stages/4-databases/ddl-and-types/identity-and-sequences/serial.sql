CREATE TEMP TABLE legacy_ticket (
    id serial PRIMARY KEY,
    subject text NOT NULL
);
INSERT INTO legacy_ticket (subject) VALUES ('Legacy') RETURNING id;

CREATE TEMP SEQUENCE explicit_ticket_id_seq AS integer;
CREATE TEMP TABLE explicit_ticket (
    id integer NOT NULL DEFAULT nextval('explicit_ticket_id_seq') PRIMARY KEY,
    subject text NOT NULL
);
ALTER SEQUENCE explicit_ticket_id_seq OWNED BY explicit_ticket.id;
INSERT INTO explicit_ticket (subject) VALUES ('Expanded') RETURNING id;
