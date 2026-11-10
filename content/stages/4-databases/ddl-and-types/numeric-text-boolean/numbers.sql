SELECT pg_typeof(12::integer), pg_typeof(12::bigint),
       pg_typeof(19.95::numeric), pg_typeof(0.1::real),
       pg_typeof(0.1::double precision);
SELECT 5 / 2 AS whole, 5::numeric / 2 AS fractional;
SELECT (0.1::numeric + 0.2::numeric) = 0.3::numeric AS exact,
       (0.1::double precision + 0.2::double precision)
           = 0.3::double precision AS approximate;
SELECT 12.345::numeric(5,2), (-12.345)::numeric(5,2);
