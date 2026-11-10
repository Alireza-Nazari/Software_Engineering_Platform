CREATE TEMP TABLE supplies (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    label TEXT NOT NULL DEFAULT 'Unnamed',
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    note TEXT DEFAULT 'pending'
);
INSERT INTO supplies (label, quantity, note) VALUES
    ('Pencil', DEFAULT, DEFAULT),
    ('Ruler', 6, NULL);
INSERT INTO supplies DEFAULT VALUES;
SELECT id, label, quantity, note FROM supplies ORDER BY id;
