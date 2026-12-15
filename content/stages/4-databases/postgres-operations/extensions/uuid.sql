BEGIN;
SELECT pg_typeof(gen_random_uuid())::text AS core_type;
CREATE SCHEMA extension_demo;
CREATE EXTENSION "uuid-ossp" WITH SCHEMA extension_demo VERSION '1.1';

SELECT extension_demo.uuid_generate_v5(
           extension_demo.uuid_ns_url(), 'https://catalog.example/books/42'
       ) AS repeatable_id;

SELECT extension_demo.uuid_generate_v5(extension_demo.uuid_ns_url(), 'book:42')
     = extension_demo.uuid_generate_v5(extension_demo.uuid_ns_url(), 'book:42') AS same_input;
ROLLBACK;
