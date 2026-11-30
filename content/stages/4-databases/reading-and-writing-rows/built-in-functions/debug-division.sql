-- 1. The buggy report: 7 successes over 2 batches, shown as a rounded ratio.
SELECT round(CAST(7 / 2 AS numeric), 2) AS buggy_ratio;

-- 2. Expose the intermediate value and its type.
SELECT 7 / 2 AS step_1_division,
       pg_typeof(7 / 2) AS step_1_type,
       CAST(7 / 2 AS numeric) AS step_2_cast,
       pg_typeof(CAST(7 / 2 AS numeric)) AS step_2_type;

-- 3. The fix: convert an input before dividing.
SELECT round(CAST(7 AS numeric) / 2, 2) AS fixed_ratio;

-- 4. Alternative: a numeric literal forces numeric division.
SELECT round(7 * 1.0 / 2, 2) AS alternative_ratio,
       pg_typeof(7 * 1.0) AS literal_type;
