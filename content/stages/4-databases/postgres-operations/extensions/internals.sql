BEGIN;
CREATE SCHEMA extension_demo;
CREATE EXTENSION pg_trgm WITH SCHEMA extension_demo VERSION '1.6';

SELECT e.extname, e.extversion, p.proname, l.lanname, d.deptype
FROM pg_extension AS e
JOIN pg_depend AS d ON d.refobjid = e.oid
    AND d.refclassid = 'pg_extension'::regclass
    AND d.classid = 'pg_proc'::regclass AND d.deptype = 'e'
JOIN pg_proc AS p ON p.oid = d.objid
JOIN pg_language AS l ON l.oid = p.prolang
WHERE e.extname = 'pg_trgm' AND p.proname = 'similarity';

SELECT extension_demo.show_trgm('cat') AS padded_keys;
ROLLBACK;
