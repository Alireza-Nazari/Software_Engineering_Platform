CREATE TEMP TABLE ticket (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    subject text NOT NULL
);
SELECT column_name, data_type, is_identity, identity_generation
FROM information_schema.columns
WHERE table_schema = (
    SELECT nspname FROM pg_namespace WHERE oid = pg_my_temp_schema()
)
AND table_name = 'ticket' AND column_name = 'id';
SELECT pg_get_serial_sequence('ticket', 'id') IS NOT NULL AS has_sequence;
