WITH sample AS (
  SELECT '{"projector":false,"note":null}'::jsonb AS options
)
SELECT options -> 'projector' AS json_value,
       pg_typeof(options -> 'projector') AS json_type,
       pg_typeof(options ->> 'projector') AS text_type,
       options ? 'note' AS has_note,
       options ->> 'note' IS NULL AS note_is_sql_null,
       options ? 'missing' AS has_missing
FROM sample;

WITH sample AS (
  SELECT ARRAY['projector', 'whiteboard', 'projector']::text[] AS tags
)
SELECT tags[1] AS first_tag,
       cardinality(tags) AS entries,
       'whiteboard' = ANY(tags) AS includes_whiteboard,
       tags @> ARRAY['projector', 'projector']::text[] AS contains_request
FROM sample;
