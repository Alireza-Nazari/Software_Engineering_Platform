BEGIN;
CREATE SCHEMA extension_demo;
CREATE EXTENSION pgcrypto WITH SCHEMA extension_demo VERSION '1.3';

SELECT encode(extension_demo.digest('catalog-v1', 'sha256'), 'hex') AS fingerprint;

SELECT extension_demo.hmac('catalog-v1', 'demo-key', 'sha256')
    <> extension_demo.hmac('catalog-v2', 'demo-key', 'sha256') AS changed_message;

CREATE TEMP TABLE demo_verifier (password_hash text NOT NULL);
INSERT INTO demo_verifier
VALUES (extension_demo.crypt('demo-only', extension_demo.gen_salt('bf', 6)));

SELECT extension_demo.crypt('demo-only', password_hash) = password_hash AS accepts_match,
       extension_demo.crypt('wrong', password_hash) = password_hash AS accepts_wrong
FROM demo_verifier;
ROLLBACK;
