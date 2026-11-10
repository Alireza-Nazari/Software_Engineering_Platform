CREATE TEMP TABLE availability_sample (position integer, available boolean);
INSERT INTO availability_sample VALUES (1, TRUE), (2, FALSE), (3, NULL);
SELECT position, available, available IS FALSE AS confirmed_no,
       available IS NOT TRUE AS not_confirmed_yes,
       available IS NULL AS unknown
FROM availability_sample ORDER BY position;
SELECT position FROM availability_sample WHERE available = NULL;
SELECT position FROM availability_sample WHERE available IS NULL;
