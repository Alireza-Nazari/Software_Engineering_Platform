SET work_mem = '4MB';
SHOW work_mem;
BEGIN;
SET LOCAL work_mem = '16MB';
SHOW work_mem;
COMMIT;
SHOW work_mem;
RESET work_mem;
