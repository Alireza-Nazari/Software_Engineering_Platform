DO $$
DECLARE
    actual text[];
BEGIN
    SELECT array_agg(title || ' / ' || score::text ORDER BY score DESC, title)
    INTO actual FROM search_results;
    IF actual IS DISTINCT FROM ARRAY['postgre / 1.000', 'postgres / 0.700'] THEN
        RAISE EXCEPTION 'Unexpected matches: %', actual;
    END IF;
    IF NOT EXISTS (
        SELECT FROM pg_index AS i
        JOIN pg_class AS idx ON idx.oid = i.indexrelid
        JOIN pg_am AS am ON am.oid = idx.relam
        JOIN pg_opclass AS op ON op.oid = i.indclass[0]
        WHERE i.indrelid = 'demo_titles'::regclass AND i.indisvalid
          AND am.amname = 'gin' AND op.opcname = 'gin_trgm_ops'
    ) THEN
        RAISE EXCEPTION 'A valid GIN trigram index is required';
    END IF;
END
$$;
SELECT 'search checks passed' AS result;
ROLLBACK;
