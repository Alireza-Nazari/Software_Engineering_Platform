CREATE TEMP SEQUENCE batch_number AS bigint
    START WITH 10 INCREMENT BY 5 NO CYCLE;
SELECT nextval('batch_number');
SELECT nextval('batch_number');
SELECT currval('batch_number');
SELECT setval('batch_number', 40, true);
SELECT nextval('batch_number');
SELECT setval('batch_number', 40, false);
SELECT nextval('batch_number');
