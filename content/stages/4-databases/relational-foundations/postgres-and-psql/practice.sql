BEGIN;
CREATE TEMP TABLE books (book_id integer, title text);
INSERT INTO books (book_id, title)
VALUES (2, 'Database Notes'), (1, 'First Queries');
SELECT book_id, title FROM books ORDER BY book_id;
ROLLBACK;
