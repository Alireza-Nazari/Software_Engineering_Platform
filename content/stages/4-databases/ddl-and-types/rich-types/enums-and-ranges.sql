BEGIN;
CREATE TYPE booking_state AS ENUM ('requested', 'confirmed', 'cancelled');
SELECT state
FROM (VALUES
  ('cancelled'::booking_state),
  ('requested'::booking_state),
  ('confirmed'::booking_state)
) AS sample(state)
ORDER BY state;
SELECT int4range(1, 3, '[]') AS canonical,
       isempty(int4range(3, 3, '[)')) AS is_empty,
       int4range(1, 3, '[)') @> 3 AS includes_end,
       int4range(1, 3, '[)') && int4range(3, 5, '[)') AS adjacent_overlap;
ROLLBACK;
