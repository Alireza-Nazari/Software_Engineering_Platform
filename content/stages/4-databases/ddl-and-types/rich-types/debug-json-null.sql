SELECT label,
       options ? 'projector' AS present,
       jsonb_typeof(options -> 'projector') AS value_kind,
       options ->> 'projector' IS NULL AS text_is_sql_null
FROM (VALUES
  (1, 'missing', '{}'::jsonb),
  (2, 'json null', '{"projector":null}'::jsonb),
  (3, 'false', '{"projector":false}'::jsonb)
) AS sample(position, label, options)
ORDER BY position;
