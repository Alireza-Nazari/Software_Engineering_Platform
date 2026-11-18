SELECT pg_column_size(12::integer), pg_column_size(12::bigint), pg_column_size(19.95::numeric), pg_column_size('00127'::text), pg_column_size(1e20::double precision);
