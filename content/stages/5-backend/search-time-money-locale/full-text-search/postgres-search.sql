-- PostgreSQL 16. Run with psql -X -qAt -v ON_ERROR_STOP=1 -f this-file.sql.
-- All lesson data is temporary, and the transaction is rolled back.
BEGIN;
CREATE TEMP TABLE search_documents (
    id integer PRIMARY KEY,
    tenant_id text NOT NULL,
    title text NOT NULL,
    body text,
    search_vector tsvector GENERATED ALWAYS AS (
        setweight(to_tsvector('english', title), 'A') ||
        setweight(to_tsvector('english', coalesce(body, '')), 'B')
    ) STORED
);
INSERT INTO search_documents (id, tenant_id, title, body) VALUES
    (1, 'north', 'Running shoes', 'Light shoes for the road'),
    (2, 'north', 'Trail shoes', 'Shoes for running on trails'),
    (3, 'south', 'Running shoes', 'Private supplier notes');
CREATE INDEX search_documents_gin ON search_documents USING GIN (search_vector);

SELECT to_tsvector('english', 'Running shoes');
SELECT websearch_to_tsquery('english', 'running shoes');

PREPARE lesson_search(text, text) AS
    SELECT d.id, d.title
    FROM search_documents AS d
    CROSS JOIN websearch_to_tsquery('english', $1) AS q(terms)
    WHERE d.tenant_id = $2 AND d.search_vector @@ q.terms
    ORDER BY ts_rank(d.search_vector, q.terms) DESC, d.id
    LIMIT 10;

EXECUTE lesson_search('running shoes', 'north');
-- A write in this transaction also updates its stored vector and index entries.
UPDATE search_documents SET title = 'Rain boots', body = NULL WHERE id = 1;
EXECUTE lesson_search('running shoes', 'north');
EXECUTE lesson_search('rain boots', 'north');
DEALLOCATE lesson_search;
ROLLBACK;
