SHOW work_mem;
BEGIN;
SET work_mem = '32MB';

SELECT name, setting, unit, source, reset_val,
       sourcefile, sourceline, pending_restart
FROM pg_settings
WHERE name IN ('shared_buffers', 'work_mem', 'max_connections')
ORDER BY name;

SELECT name, setting, applied, error
FROM pg_file_settings
WHERE name IN ('shared_buffers', 'work_mem', 'max_connections')
   OR error IS NOT NULL
ORDER BY seqno;

ROLLBACK;
SHOW work_mem;
