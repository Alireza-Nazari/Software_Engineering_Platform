-- SE Academy seed database "company": departments and an employee hierarchy.
-- employees.manager_id references employees.id (a self-join / recursive CTE playground).
PRAGMA foreign_keys = ON;

CREATE TABLE departments (
  id        INTEGER PRIMARY KEY,
  name      TEXT NOT NULL UNIQUE,
  location  TEXT NOT NULL
);

CREATE TABLE employees (
  id          INTEGER PRIMARY KEY,
  name        TEXT    NOT NULL,
  title       TEXT    NOT NULL,
  dept_id     INTEGER REFERENCES departments(id),
  manager_id  INTEGER REFERENCES employees(id),   -- NULL: top of the hierarchy
  salary      INTEGER NOT NULL,
  hired_on    TEXT    NOT NULL
);

INSERT INTO departments (id, name, location) VALUES
  (1, 'Engineering', 'Berlin'),
  (2, 'Product',     'Berlin'),
  (3, 'Sales',       'Lisbon'),
  (4, 'Research',    'Remote');

INSERT INTO employees (id, name, title, dept_id, manager_id, salary, hired_on) VALUES
  (1,  'Iris',   'CEO',                  NULL, NULL, 210000, '2018-03-01'),
  (2,  'Jonas',  'VP Engineering',       1,    1,    180000, '2018-06-15'),
  (3,  'Kemal',  'Engineering Manager',  1,    2,    150000, '2019-02-01'),
  (4,  'Lena',   'Senior Engineer',      1,    3,    135000, '2019-09-09'),
  (5,  'Mateo',  'Engineer',             1,    3,    105000, '2021-01-11'),
  (6,  'Nora',   'Engineer',             1,    3,    102000, '2022-05-30'),
  (7,  'Oskar',  'Head of Product',      2,    1,    160000, '2019-04-22'),
  (8,  'Priya',  'Product Manager',      2,    7,    120000, '2020-08-03'),
  (9,  'Quinn',  'Head of Sales',        3,    1,    150000, '2020-01-06'),
  (10, 'Rosa',   'Account Executive',    3,    9,     90000, '2022-02-14'),
  (11, 'Sven',   'Account Executive',    3,    9,     88000, '2023-07-01'),
  (12, 'Tariq',  'Research Engineer',    4,    2,    125000, '2021-11-15');
