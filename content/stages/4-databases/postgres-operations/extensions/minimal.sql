BEGIN;
CREATE EXTENSION pg_trgm;
SELECT similarity('postgres', 'postgres') AS identical;
ROLLBACK;
