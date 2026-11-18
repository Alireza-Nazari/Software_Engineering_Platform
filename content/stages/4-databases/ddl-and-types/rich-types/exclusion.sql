BEGIN;
SET LOCAL TIME ZONE 'UTC';
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TABLE room_slot (
  room_id integer,
  slot tstzrange,
  EXCLUDE USING gist (room_id WITH =, slot WITH &&)
);
INSERT INTO room_slot VALUES
  (7, tstzrange('2026-11-10 09:00+00', '2026-11-10 11:00+00', '[)'));
INSERT INTO room_slot VALUES
  (7, tstzrange('2026-11-10 11:00+00', '2026-11-10 13:00+00', '[)'));
SELECT room_id, slot FROM room_slot ORDER BY lower(slot);
INSERT INTO room_slot VALUES
  (7, tstzrange('2026-11-10 10:00+00', '2026-11-10 12:00+00', '[)'));
ROLLBACK;
