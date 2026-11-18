SELECT '00127'::text AS preserved, '00127'::integer AS converted;
SELECT char_length('é'), octet_length('é');
SELECT 'catalog'::varchar(3) AS explicit_truncation;
CREATE TEMP TABLE label_sample (label varchar(3));
INSERT INTO label_sample VALUES ('cat');
SELECT label FROM label_sample;
SELECT pg_column_size('00127'::text), pg_column_size('00127'::varchar(255));
