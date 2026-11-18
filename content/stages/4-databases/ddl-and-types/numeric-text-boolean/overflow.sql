DO $$
BEGIN
    PERFORM (2147483647::integer + 1::integer)::bigint;
EXCEPTION WHEN numeric_value_out_of_range THEN
    RAISE NOTICE 'integer addition overflowed before the outer cast';
END;
$$;
SELECT 2147483647::bigint + 1::integer AS widened_before_addition;
DO $$
BEGIN
    PERFORM 999.995::numeric(5,2);
EXCEPTION WHEN numeric_value_out_of_range THEN
    RAISE NOTICE 'rounded decimal no longer fits numeric(5,2)';
END;
$$;
SELECT 999.995::numeric(6,2) AS wider_decimal;
