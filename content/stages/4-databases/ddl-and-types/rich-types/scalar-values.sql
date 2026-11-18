SELECT 'A1420E40-09DE-4C1D-889A-010203040506'::uuid;
SELECT pg_typeof(gen_random_uuid());
SELECT octet_length(decode('00ff41', 'hex')) AS bytes,
       encode(decode('00ff41', 'hex'), 'hex') AS hex_text;
