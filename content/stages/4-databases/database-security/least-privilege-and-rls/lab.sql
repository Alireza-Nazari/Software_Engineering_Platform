-- Verified with PostgreSQL / psql 16.14 on 2026-12-15.
-- Run with psql -X --set=ON_ERROR_STOP=1 --file=lab.sql.
-- Use a disposable database cluster and a superuser connection for test setup.
-- All objects and cluster-wide roles created here are rolled back.
-- Start a fresh psql session with no app.tenant_id supplied in PGOPTIONS.
\set ON_ERROR_STOP on
\pset pager off
BEGIN;

-- Test a genuinely absent setting before any set_config call creates it.
DO $$
BEGIN
    IF current_setting('app.tenant_id', true) IS NOT NULL THEN
        RAISE EXCEPTION 'Start with app.tenant_id unset in a fresh session';
    END IF;
END $$;

CREATE ROLE sea_rls_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
CREATE ROLE sea_rls_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
CREATE SCHEMA sea_rls AUTHORIZATION sea_rls_owner;
SET LOCAL ROLE sea_rls_owner;

CREATE TABLE sea_rls.tenant (
    tenant_id text PRIMARY KEY,
    name text NOT NULL
);
CREATE TABLE sea_rls.invoice (
    tenant_id text NOT NULL REFERENCES sea_rls.tenant,
    invoice_id integer NOT NULL,
    amount integer NOT NULL CHECK (amount > 0),
    PRIMARY KEY (tenant_id, invoice_id)
);
INSERT INTO sea_rls.tenant VALUES ('alpha', 'Alpha Bakery'), ('beta', 'Beta Bikes');
INSERT INTO sea_rls.invoice VALUES
    ('alpha', 101, 40), ('alpha', 102, 80), ('beta', 201, 90);

REVOKE ALL ON SCHEMA sea_rls FROM PUBLIC;
REVOKE ALL ON sea_rls.invoice FROM PUBLIC;
GRANT USAGE ON SCHEMA sea_rls TO sea_rls_runtime;
GRANT SELECT, INSERT, UPDATE ON sea_rls.invoice TO sea_rls_runtime;
-- Global to this creator in this database, not limited to one schema.
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

\echo 1. Minimal grants: SELECT is allowed; DELETE and TRUNCATE are not.
SET LOCAL ROLE sea_rls_runtime;
SELECT current_user,
       has_table_privilege(current_user, 'sea_rls.invoice', 'SELECT') AS can_read,
       has_table_privilege(current_user, 'sea_rls.invoice', 'DELETE') AS can_delete,
       has_table_privilege(current_user, 'sea_rls.invoice', 'TRUNCATE') AS can_truncate;
DO $$
BEGIN
    IF (SELECT count(*) FROM sea_rls.invoice) <> 3 THEN
        RAISE EXCEPTION 'Before enabling RLS, SELECT must expose all three rows';
    END IF;
    BEGIN
        ALTER TABLE sea_rls.invoice ADD COLUMN internal_note text;
        RAISE EXCEPTION 'Runtime unexpectedly altered the table definition';
    EXCEPTION WHEN insufficient_privilege THEN
        RAISE NOTICE 'Runtime cannot alter its table';
    END;
END $$;

SET LOCAL ROLE sea_rls_owner;
ALTER TABLE sea_rls.invoice ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
    IF (SELECT count(*) FROM sea_rls.invoice) <> 3 THEN
        RAISE EXCEPTION 'The owner normally bypasses row policies';
    END IF;
END $$;
ALTER TABLE sea_rls.invoice FORCE ROW LEVEL SECURITY;
DO $$
BEGIN
    IF NOT row_security_active('sea_rls.invoice'::regclass)
       OR (SELECT count(*) FROM sea_rls.invoice) <> 0 THEN
        RAISE EXCEPTION 'FORCE must subject this non-superuser owner to default deny';
    END IF;
END $$;
SET LOCAL ROLE sea_rls_runtime;
DO $$
BEGIN
    IF (SELECT count(*) FROM sea_rls.invoice) <> 0 THEN
        RAISE EXCEPTION 'No applicable policy must deny all rows';
    END IF;
END $$;

SET LOCAL ROLE sea_rls_owner;
CREATE POLICY tenant_scope ON sea_rls.invoice
    FOR ALL TO sea_rls_runtime
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), ''))
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), ''));
-- A policy does not supply a missing table privilege.
REVOKE SELECT ON sea_rls.invoice FROM sea_rls_runtime;
SET LOCAL ROLE sea_rls_runtime;
DO $$
BEGIN
    BEGIN
        PERFORM invoice_id FROM sea_rls.invoice;
        RAISE EXCEPTION 'A policy unexpectedly supplied SELECT permission';
    EXCEPTION WHEN insufficient_privilege THEN
        RAISE NOTICE 'SELECT without a table grant rejected';
    END;
END $$;
SET LOCAL ROLE sea_rls_owner;
GRANT SELECT ON sea_rls.invoice TO sea_rls_runtime;
SET LOCAL ROLE sea_rls_runtime;
DO $$
BEGIN
    IF (SELECT count(*) FROM sea_rls.invoice) <> 0 THEN
        RAISE EXCEPTION 'Unset tenant context must deny all rows';
    END IF;
    BEGIN
        INSERT INTO sea_rls.invoice VALUES ('alpha', 104, 50);
        RAISE EXCEPTION 'INSERT without tenant context unexpectedly succeeded';
    EXCEPTION WHEN insufficient_privilege THEN
        RAISE NOTICE 'INSERT without tenant context rejected';
    END;
END $$;
SELECT set_config('app.tenant_id', '', true);
DO $$
BEGIN
    IF (SELECT count(*) FROM sea_rls.invoice) <> 0 THEN
        RAISE EXCEPTION 'Empty tenant context must deny all rows';
    END IF;
END $$;

\echo 2. Intermediate: a SELECT without a tenant WHERE clause.
SAVEPOINT before_request;
SELECT set_config('app.tenant_id', 'alpha', true);
SELECT tenant_id, invoice_id, amount FROM sea_rls.invoice ORDER BY invoice_id;

\echo 3. Advanced: positive controls and negative authorization tests.
DO $$
DECLARE
    changed integer;
BEGIN
    IF current_user <> 'sea_rls_runtime'
       OR NOT row_security_active('sea_rls.invoice'::regclass) THEN
        RAISE EXCEPTION 'Tests must run as runtime with RLS active';
    END IF;
    IF (SELECT rolsuper OR rolbypassrls FROM pg_roles WHERE rolname = current_user)
       OR pg_has_role(current_user, 'sea_rls_owner', 'MEMBER') THEN
        RAISE EXCEPTION 'Runtime must not bypass RLS or inherit ownership';
    END IF;
    IF (SELECT array_agg(invoice_id ORDER BY invoice_id) FROM sea_rls.invoice)
       IS DISTINCT FROM ARRAY[101, 102] THEN
        RAISE EXCEPTION 'Alpha must see exactly its two initial invoices';
    END IF;
    INSERT INTO sea_rls.invoice VALUES ('alpha', 103, 60);
    UPDATE sea_rls.invoice SET amount = 41 WHERE invoice_id = 101;
    GET DIAGNOSTICS changed = ROW_COUNT;
    IF changed <> 1 THEN RAISE EXCEPTION 'Own-row update failed'; END IF;
    IF (SELECT amount FROM sea_rls.invoice WHERE invoice_id = 101)
       IS DISTINCT FROM 41
       OR (SELECT amount FROM sea_rls.invoice WHERE invoice_id = 103)
       IS DISTINCT FROM 60 THEN
        RAISE EXCEPTION 'Successful writes must store the requested values';
    END IF;

    BEGIN
        INSERT INTO sea_rls.invoice VALUES ('beta', 202, 70);
        RAISE EXCEPTION 'Cross-tenant INSERT unexpectedly succeeded';
    EXCEPTION WHEN insufficient_privilege THEN
        RAISE NOTICE 'Cross-tenant INSERT rejected';
    END;
    BEGIN
        UPDATE sea_rls.invoice SET tenant_id = 'beta' WHERE invoice_id = 103;
        RAISE EXCEPTION 'Tenant reassignment unexpectedly succeeded';
    EXCEPTION WHEN insufficient_privilege THEN
        RAISE NOTICE 'Tenant reassignment rejected';
    END;

    UPDATE sea_rls.invoice SET amount = 91 WHERE invoice_id = 201;
    GET DIAGNOSTICS changed = ROW_COUNT;
    IF changed <> 0 THEN RAISE EXCEPTION 'Hidden row was updated'; END IF;
    BEGIN
        DELETE FROM sea_rls.invoice WHERE invoice_id = 101;
        RAISE EXCEPTION 'DELETE unexpectedly succeeded';
    EXCEPTION WHEN insufficient_privilege THEN
        RAISE NOTICE 'DELETE rejected by table privileges';
    END;
    BEGIN
        TRUNCATE sea_rls.invoice;
        RAISE EXCEPTION 'TRUNCATE unexpectedly succeeded';
    EXCEPTION WHEN insufficient_privilege THEN
        RAISE NOTICE 'TRUNCATE rejected by table privileges';
    END;
END $$;

\echo 4. Debugging: an extra permissive policy opens the other tenant.
SET LOCAL ROLE sea_rls_owner;
CREATE POLICY accidental_read_all ON sea_rls.invoice
    FOR SELECT TO sea_rls_runtime USING (true);
SET LOCAL ROLE sea_rls_runtime;
-- The deliberate broad read policy lets us inspect both tenants after denials.
DO $$
BEGIN
    IF (SELECT array_agg(tenant_id || ':' || invoice_id::text || ':' || amount::text
                         ORDER BY tenant_id, invoice_id) FROM sea_rls.invoice)
       IS DISTINCT FROM ARRAY['alpha:101:41', 'alpha:102:80',
                              'alpha:103:60', 'beta:201:90'] THEN
        RAISE EXCEPTION 'Rejected writes must leave both tenants unchanged';
    END IF;
END $$;
SELECT current_user, row_security_active('sea_rls.invoice'::regclass);
SELECT policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies WHERE schemaname = 'sea_rls' ORDER BY policyname;
DO $$
BEGIN
    IF (SELECT count(*) FROM sea_rls.invoice) <> 4 THEN
        RAISE EXCEPTION 'The extra permissive policy should expose four rows';
    END IF;
END $$;
SET LOCAL ROLE sea_rls_owner;
DROP POLICY accidental_read_all ON sea_rls.invoice;
SET LOCAL ROLE sea_rls_runtime;
DO $$
BEGIN
    IF (SELECT array_agg(invoice_id ORDER BY invoice_id) FROM sea_rls.invoice)
       IS DISTINCT FROM ARRAY[101, 102, 103] THEN
        RAISE EXCEPTION 'Removing the broad policy must restore isolation';
    END IF;
END $$;
EXPLAIN (COSTS OFF) SELECT invoice_id FROM sea_rls.invoice;

\echo 5. Least privilege: replace table-wide UPDATE with an amount-only grant.
SET LOCAL ROLE sea_rls_owner;
-- A column revoke cannot cancel the existing table-wide grant.
REVOKE UPDATE (tenant_id) ON sea_rls.invoice FROM sea_rls_runtime;
DO $$
BEGIN
    IF NOT has_column_privilege('sea_rls_runtime', 'sea_rls.invoice', 'tenant_id', 'UPDATE') THEN
        RAISE EXCEPTION 'The table-wide grant must still allow updating tenant_id';
    END IF;
END $$;
REVOKE UPDATE ON sea_rls.invoice FROM sea_rls_runtime;
GRANT UPDATE (amount) ON sea_rls.invoice TO sea_rls_runtime;
SET LOCAL ROLE sea_rls_runtime;
DO $$
BEGIN
    UPDATE sea_rls.invoice SET amount = 42 WHERE invoice_id = 101;
    IF (SELECT amount FROM sea_rls.invoice WHERE invoice_id = 101) IS DISTINCT FROM 42 THEN
        RAISE EXCEPTION 'Amount-only UPDATE must work';
    END IF;
    BEGIN
        -- Even assigning the same tenant is forbidden by the column grant.
        UPDATE sea_rls.invoice SET tenant_id = 'alpha' WHERE invoice_id = 101;
        RAISE EXCEPTION 'The tenant column unexpectedly remained writable';
    EXCEPTION WHEN insufficient_privilege THEN
        RAISE NOTICE 'Tenant column UPDATE rejected by column privileges';
    END;
END $$;
SELECT has_column_privilege(current_user, 'sea_rls.invoice', 'amount', 'UPDATE') AS can_edit_amount,
       has_column_privilege(current_user, 'sea_rls.invoice', 'tenant_id', 'UPDATE') AS can_edit_tenant;

\echo 6. Real world: clear request state, then reuse the same session for Beta.
-- Rolling back before SET LOCAL restores context and undoes request writes.
ROLLBACK TO SAVEPOINT before_request;
DO $$
BEGIN
    IF NULLIF(current_setting('app.tenant_id', true), '') IS NOT NULL
       OR (SELECT count(*) FROM sea_rls.invoice) <> 0 THEN
        RAISE EXCEPTION 'Request rollback must restore empty context';
    END IF;
END $$;
SELECT set_config('app.tenant_id', 'beta', true);
SELECT tenant_id, invoice_id, amount FROM sea_rls.invoice ORDER BY invoice_id;
DO $$
BEGIN
    IF (SELECT array_agg(invoice_id ORDER BY invoice_id) FROM sea_rls.invoice)
       IS DISTINCT FROM ARRAY[201] THEN
        RAISE EXCEPTION 'Beta must see only invoice 201';
    END IF;
    IF (SELECT amount FROM sea_rls.invoice WHERE invoice_id = 201)
       IS DISTINCT FROM 90 THEN
        RAISE EXCEPTION 'Alpha must not change the hidden Beta invoice';
    END IF;
    INSERT INTO sea_rls.invoice VALUES ('beta', 202, 70);
    UPDATE sea_rls.invoice SET amount = 91 WHERE invoice_id = 201;
    IF (SELECT amount FROM sea_rls.invoice WHERE invoice_id = 201)
       IS DISTINCT FROM 91
       OR (SELECT amount FROM sea_rls.invoice WHERE invoice_id = 202)
       IS DISTINCT FROM 70 THEN
        RAISE EXCEPTION 'Beta must be able to write its own rows';
    END IF;
END $$;

\echo All authorization assertions passed; rolling back the lab.
ROLLBACK;

\echo 7. Check actual transaction-end setting cleanup in this private psql session.
-- No lab roles or objects remain. Only session settings change below.
SELECT set_config('app.tenant_id', '', false);
BEGIN;
SELECT set_config('app.tenant_id', 'alpha', true);
COMMIT;
DO $$
BEGIN
    IF NULLIF(current_setting('app.tenant_id', true), '') IS NOT NULL THEN
        RAISE EXCEPTION 'COMMIT must restore the empty session baseline';
    END IF;
END $$;
BEGIN;
SELECT set_config('app.tenant_id', 'beta', true);
ROLLBACK;
DO $$
BEGIN
    IF NULLIF(current_setting('app.tenant_id', true), '') IS NOT NULL THEN
        RAISE EXCEPTION 'ROLLBACK must restore the empty session baseline';
    END IF;
END $$;
\echo Transaction-end setting assertions passed.

\echo 8. A stale session value returns after the local override ends.
SELECT set_config('app.tenant_id', 'alpha', false);
BEGIN;
SELECT set_config('app.tenant_id', 'beta', true);
COMMIT;
DO $$
BEGIN
    IF current_setting('app.tenant_id', true) IS DISTINCT FROM 'alpha' THEN
        RAISE EXCEPTION 'COMMIT must restore the previous session value';
    END IF;
END $$;
BEGIN;
SELECT set_config('app.tenant_id', 'beta', true);
ROLLBACK;
DO $$
BEGIN
    IF current_setting('app.tenant_id', true) IS DISTINCT FROM 'alpha' THEN
        RAISE EXCEPTION 'ROLLBACK must restore the previous session value';
    END IF;
END $$;
SELECT set_config('app.tenant_id', '', false);
\echo Session-baseline assertions passed; context reset to empty.
