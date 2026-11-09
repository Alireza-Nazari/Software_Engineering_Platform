-- SE Academy seed database "shop": a small online shop.
-- Used by SQL cells with setup="shop" and the playground. Loaded into a fresh in-memory
-- SQLite database before every run, so learners can change anything without breaking it.
PRAGMA foreign_keys = ON;

CREATE TABLE customers (
  id         INTEGER PRIMARY KEY,
  name       TEXT    NOT NULL,
  email      TEXT    NOT NULL UNIQUE,
  city       TEXT,                       -- NULL: city not provided
  joined_on  TEXT    NOT NULL            -- ISO 8601 date
);

CREATE TABLE products (
  id        INTEGER PRIMARY KEY,
  name      TEXT    NOT NULL,
  category  TEXT    NOT NULL,
  price     REAL    NOT NULL CHECK (price >= 0),
  stock     INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE orders (
  id           INTEGER PRIMARY KEY,
  customer_id  INTEGER NOT NULL REFERENCES customers(id),
  ordered_on   TEXT    NOT NULL,
  status       TEXT    NOT NULL CHECK (status IN ('pending', 'shipped', 'delivered', 'cancelled'))
);

CREATE TABLE order_items (
  order_id    INTEGER NOT NULL REFERENCES orders(id),
  product_id  INTEGER NOT NULL REFERENCES products(id),
  quantity    INTEGER NOT NULL CHECK (quantity > 0),
  unit_price  REAL    NOT NULL,
  PRIMARY KEY (order_id, product_id)
);

INSERT INTO customers (id, name, email, city, joined_on) VALUES
  (1, 'Ada Lovelace',     'ada@example.com',     'London',    '2024-01-15'),
  (2, 'Alan Turing',      'alan@example.com',    'Manchester','2024-02-03'),
  (3, 'Grace Hopper',     'grace@example.com',   'New York',  '2024-02-20'),
  (4, 'Edsger Dijkstra',  'edsger@example.com',  'Amsterdam', '2024-03-11'),
  (5, 'Barbara Liskov',   'barbara@example.com', 'Boston',    '2024-04-01'),
  (6, 'Donald Knuth',     'donald@example.com',  NULL,        '2024-05-23'),
  (7, 'Margaret Hamilton','margaret@example.com','Boston',    '2024-06-30'),
  (8, 'Ken Thompson',     'ken@example.com',     NULL,        '2024-07-07');

INSERT INTO products (id, name, category, price, stock) VALUES
  (1,  'Mechanical keyboard', 'hardware', 89.5,  12),
  (2,  'USB-C hub',           'hardware', 34.0,  40),
  (3,  '27-inch monitor',     'hardware', 249.99, 5),
  (4,  'Noise-cancelling headphones', 'hardware', 179.0, 0),
  (5,  'The C Programming Language', 'books', 45.0, 18),
  (6,  'Designing Data-Intensive Applications', 'books', 52.5, 9),
  (7,  'Clean Architecture',  'books',    38.0,  0),
  (8,  'Code editor licence', 'software', 59.0,  999),
  (9,  'Cloud credits (100)', 'software', 100.0, 999),
  (10, 'Laptop stand',        'hardware', 29.9,  25);

INSERT INTO orders (id, customer_id, ordered_on, status) VALUES
  (1,  1, '2024-08-01', 'delivered'),
  (2,  1, '2024-09-14', 'delivered'),
  (3,  2, '2024-09-15', 'shipped'),
  (4,  3, '2024-10-02', 'delivered'),
  (5,  3, '2024-10-20', 'cancelled'),
  (6,  4, '2024-11-05', 'pending'),
  (7,  5, '2024-11-06', 'shipped'),
  (8,  5, '2024-11-30', 'delivered'),
  (9,  6, '2024-12-12', 'pending'),
  (10, 7, '2024-12-24', 'delivered'),
  (11, 1, '2025-01-09', 'pending'),
  (12, 3, '2025-01-15', 'shipped');

INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES
  (1, 1, 1, 89.5),  (1, 5, 1, 45.0),
  (2, 6, 2, 52.5),
  (3, 3, 1, 249.99),(3, 2, 2, 34.0),
  (4, 8, 1, 59.0),  (4, 9, 3, 100.0),
  (5, 4, 1, 179.0),
  (6, 7, 1, 38.0),  (6, 5, 1, 45.0),
  (7, 10, 2, 29.9),
  (8, 1, 1, 89.5),  (8, 2, 1, 34.0), (8, 10, 1, 29.9),
  (9, 6, 1, 52.5),
  (10, 3, 2, 249.99),
  (11, 9, 1, 100.0),
  (12, 5, 3, 45.0);
-- Customer 8 (Ken Thompson) has no orders: useful for LEFT JOIN and NOT EXISTS examples.
