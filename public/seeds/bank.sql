-- SE Academy seed database "bank": accounts and transfers, for transactions, constraints
-- and aggregation. Balances are stored in cents (INTEGER) to avoid floating-point money.
PRAGMA foreign_keys = ON;

CREATE TABLE accounts (
  id             INTEGER PRIMARY KEY,
  owner          TEXT    NOT NULL,
  currency       TEXT    NOT NULL DEFAULT 'EUR',
  balance_cents  INTEGER NOT NULL CHECK (balance_cents >= 0),
  opened_on      TEXT    NOT NULL
);

CREATE TABLE transfers (
  id            INTEGER PRIMARY KEY,
  from_account  INTEGER NOT NULL REFERENCES accounts(id),
  to_account    INTEGER NOT NULL REFERENCES accounts(id),
  amount_cents  INTEGER NOT NULL CHECK (amount_cents > 0),
  made_at       TEXT    NOT NULL,
  CHECK (from_account <> to_account)
);

INSERT INTO accounts (id, owner, currency, balance_cents, opened_on) VALUES
  (1, 'Alice', 'EUR', 125000, '2023-01-10'),
  (2, 'Bob',   'EUR',  40000, '2023-03-02'),
  (3, 'Carol', 'EUR',      0, '2024-06-18'),
  (4, 'Dave',  'USD',  98050, '2024-09-01');

INSERT INTO transfers (id, from_account, to_account, amount_cents, made_at) VALUES
  (1, 1, 2, 15000, '2024-10-01T09:30:00'),
  (2, 2, 3,  5000, '2024-10-03T14:05:00'),
  (3, 1, 3, 20000, '2024-10-15T11:45:00'),
  (4, 3, 2,  2500, '2024-11-02T16:20:00'),
  (5, 4, 1, 10000, '2024-11-20T08:00:00'),
  (6, 2, 1,  7500, '2024-12-01T19:10:00');
