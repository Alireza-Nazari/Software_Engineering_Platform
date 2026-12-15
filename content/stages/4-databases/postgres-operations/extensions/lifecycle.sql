BEGIN;
CREATE SCHEMA extension_demo;
CREATE EXTENSION pg_trgm WITH SCHEMA extension_demo VERSION '1.5';
SELECT extversion FROM pg_extension WHERE extname = 'pg_trgm';

CREATE EXTENSION IF NOT EXISTS pg_trgm VERSION '1.6';
SELECT extversion FROM pg_extension WHERE extname = 'pg_trgm';

ALTER EXTENSION pg_trgm UPDATE TO '1.6';
SELECT extversion FROM pg_extension WHERE extname = 'pg_trgm';
DROP EXTENSION pg_trgm RESTRICT;
ROLLBACK;
