SELECT 7 / 2 AS integer_ratio,
       CAST(7 / 2 AS numeric) AS late_cast,
       round(CAST(7 AS numeric) / 2, 2) AS decimal_ratio,
       pg_typeof(7 / 2) AS ratio_type;

SELECT round(CAST(-2.5 AS numeric)) AS rounded,
       trunc(CAST(-2.7 AS numeric)) AS truncated,
       floor(CAST(-2.7 AS numeric)) AS floored,
       ceil(CAST(-2.7 AS numeric)) AS ceiling,
       abs(-7) AS magnitude,
       mod(7, 3) AS remainder;
