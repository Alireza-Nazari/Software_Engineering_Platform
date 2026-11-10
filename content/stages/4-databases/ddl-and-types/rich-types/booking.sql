BEGIN;
SET LOCAL TIME ZONE 'UTC';
CREATE TEMP TABLE init_temp (n integer);
CREATE TYPE pg_temp.booking_state AS ENUM ('requested', 'confirmed', 'cancelled');
CREATE TEMP TABLE booking (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id integer NOT NULL,
  options jsonb NOT NULL,
  receipt bytea NOT NULL,
  tags text[] NOT NULL,
  status pg_temp.booking_state NOT NULL,
  slot tstzrange NOT NULL
);
INSERT INTO booking VALUES (
  'a1420e40-09de-4c1d-889a-010203040506',
  7,
  '{"projector":true,"seats":4}',
  decode('00ff41', 'hex'),
  ARRAY['training', 'quiet'],
  'confirmed',
  tstzrange('2026-11-10 09:00+00', '2026-11-10 11:00+00', '[)')
);
SELECT id, status, tags[1], octet_length(receipt), options ->> 'seats'
FROM booking
WHERE room_id = 7
  AND status = 'confirmed'
  AND options @> '{"projector":true}'::jsonb
  AND slot && tstzrange('2026-11-10 10:00+00', '2026-11-10 12:00+00', '[)');
EXPLAIN (COSTS OFF)
SELECT id FROM booking WHERE options @> '{"projector":true}'::jsonb;
ROLLBACK;
