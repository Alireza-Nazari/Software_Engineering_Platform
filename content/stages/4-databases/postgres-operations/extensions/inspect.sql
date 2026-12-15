WITH wanted(name) AS (
    VALUES ('pgcrypto'), ('uuid-ossp'), ('pg_trgm')
)
SELECT current_database() AS database_name,
       w.name,
       a.name IS NOT NULL AS available,
       a.default_version,
       e.extversion AS installed_version,
       n.nspname AS object_schema
FROM wanted AS w
LEFT JOIN pg_available_extensions AS a ON a.name = w.name
LEFT JOIN pg_extension AS e ON e.extname = w.name
LEFT JOIN pg_namespace AS n ON n.oid = e.extnamespace
ORDER BY w.name;
