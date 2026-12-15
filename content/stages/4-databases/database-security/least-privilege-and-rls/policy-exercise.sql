-- Deliberately buggy PostgreSQL exercise; its assertions must initially fail.
-- Run in a fresh psql session against a disposable cluster, as a superuser.
-- Fix only the marked permission block. All objects are rolled back.
\set ON_ERROR_STOP on
BEGIN;
CREATE ROLE sea_ex_owner NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE ROLE sea_ex_runtime NOLOGIN NOSUPERUSER NOBYPASSRLS;
CREATE SCHEMA sea_ex AUTHORIZATION sea_ex_owner;
SET LOCAL ROLE sea_ex_owner;
CREATE TABLE sea_ex.invoice (
    tenant_id text NOT NULL,
    invoice_id integer NOT NULL,
    amount integer NOT NULL CHECK (amount > 0),
    PRIMARY KEY (tenant_id, invoice_id)
);
INSERT INTO sea_ex.invoice VALUES ('alpha', 101, 40), ('beta', 201, 90);
REVOKE ALL ON SCHEMA sea_ex FROM PUBLIC;
GRANT USAGE ON SCHEMA sea_ex TO sea_ex_runtime;
GRANT SELECT, UPDATE ON sea_ex.invoice TO sea_ex_runtime;
CREATE POLICY tenant_scope ON sea_ex.invoice TO sea_ex_runtime
    USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), ''))
    WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), ''));

-- Repair this block: enable the policy and allow updates only to amount.
ALTER TABLE sea_ex.invoice DISABLE ROW LEVEL SECURITY;
REVOKE UPDATE (tenant_id) ON sea_ex.invoice FROM sea_ex_runtime;
-- End of editable block.

SET LOCAL ROLE sea_ex_runtime;
SELECT set_config('app.tenant_id', 'alpha', true);
DO $$
DECLARE
    changed integer;
BEGIN
    IF (SELECT array_agg(invoice_id ORDER BY invoice_id) FROM sea_ex.invoice)
       IS DISTINCT FROM ARRAY[101] THEN
        RAISE EXCEPTION 'Alpha must see invoice 101 only';
    END IF;
    IF NOT has_column_privilege(current_user, 'sea_ex.invoice', 'amount', 'UPDATE')
       OR has_column_privilege(current_user, 'sea_ex.invoice', 'tenant_id', 'UPDATE')
       OR has_column_privilege(current_user, 'sea_ex.invoice', 'invoice_id', 'UPDATE') THEN
        RAISE EXCEPTION 'Only amount may be updated';
    END IF;
    UPDATE sea_ex.invoice SET amount = 41 WHERE invoice_id = 101;
    IF (SELECT amount FROM sea_ex.invoice WHERE invoice_id = 101) IS DISTINCT FROM 41 THEN
        RAISE EXCEPTION 'Required own-tenant update failed';
    END IF;
    UPDATE sea_ex.invoice SET amount = 91 WHERE invoice_id = 201;
    GET DIAGNOSTICS changed = ROW_COUNT;
    IF changed <> 0 THEN RAISE EXCEPTION 'A hidden invoice was updated'; END IF;
    BEGIN
        UPDATE sea_ex.invoice SET tenant_id = 'alpha' WHERE invoice_id = 101;
        RAISE EXCEPTION 'Updating tenant_id must be forbidden even without reassignment';
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;
    PERFORM set_config('app.tenant_id', '', true);
    IF (SELECT count(*) FROM sea_ex.invoice) <> 0 THEN
        RAISE EXCEPTION 'Empty context must hide all rows';
    END IF;
    PERFORM set_config('app.tenant_id', 'beta', true);
    IF (SELECT amount FROM sea_ex.invoice WHERE invoice_id = 201) IS DISTINCT FROM 90 THEN
        RAISE EXCEPTION 'The denied Alpha update changed Beta';
    END IF;
END $$;
ROLLBACK;
\echo Policy exercise passed; all exercise objects rolled back.
