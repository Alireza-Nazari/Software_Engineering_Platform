BEGIN;
SELECT pg_column_size(uuid_value) AS uuid_bytes,
       pg_column_size(text_value) AS text_bytes
FROM (VALUES (
  'a1420e40-09de-4c1d-889a-010203040506'::uuid,
  'a1420e40-09de-4c1d-889a-010203040506'::text
)) AS sample(uuid_value, text_value);
CREATE TYPE booking_state AS ENUM ('requested', 'confirmed', 'cancelled');
SELECT enumlabel, enumsortorder
FROM pg_enum
WHERE enumtypid = 'booking_state'::regtype
ORDER BY enumsortorder;
ROLLBACK;
