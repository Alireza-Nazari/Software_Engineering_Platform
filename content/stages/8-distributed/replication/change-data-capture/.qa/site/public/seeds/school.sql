-- SE Academy seed database "school": students, courses, teachers and enrollments.
-- A many-to-many relationship (students <-> courses through enrollments) with grades,
-- including NULL grades for courses still in progress.
PRAGMA foreign_keys = ON;

CREATE TABLE teachers (
  id    INTEGER PRIMARY KEY,
  name  TEXT NOT NULL,
  dept  TEXT NOT NULL
);

CREATE TABLE courses (
  id          INTEGER PRIMARY KEY,
  code        TEXT    NOT NULL UNIQUE,
  title       TEXT    NOT NULL,
  credits     INTEGER NOT NULL CHECK (credits > 0),
  teacher_id  INTEGER REFERENCES teachers(id)   -- NULL: not yet assigned
);

CREATE TABLE students (
  id     INTEGER PRIMARY KEY,
  name   TEXT    NOT NULL,
  year   INTEGER NOT NULL CHECK (year BETWEEN 1 AND 4),
  email  TEXT    UNIQUE
);

CREATE TABLE enrollments (
  student_id  INTEGER NOT NULL REFERENCES students(id),
  course_id   INTEGER NOT NULL REFERENCES courses(id),
  term        TEXT    NOT NULL,
  grade       INTEGER CHECK (grade BETWEEN 0 AND 100),  -- NULL: in progress
  PRIMARY KEY (student_id, course_id, term)
);

INSERT INTO teachers (id, name, dept) VALUES
  (1, 'Dr. Rivera', 'Computer Science'),
  (2, 'Dr. Okafor', 'Computer Science'),
  (3, 'Dr. Chen',   'Mathematics');

INSERT INTO courses (id, code, title, credits, teacher_id) VALUES
  (1, 'CS101', 'Introduction to Programming', 4, 1),
  (2, 'CS201', 'Data Structures',             4, 2),
  (3, 'CS301', 'Databases',                   3, 2),
  (4, 'MA101', 'Discrete Mathematics',        3, 3),
  (5, 'CS350', 'Distributed Systems',         3, NULL);

INSERT INTO students (id, name, year, email) VALUES
  (1, 'Amina',  1, 'amina@uni.example'),
  (2, 'Bruno',  2, 'bruno@uni.example'),
  (3, 'Chloe',  2, NULL),
  (4, 'Dmitri', 3, 'dmitri@uni.example'),
  (5, 'Esi',    4, 'esi@uni.example'),
  (6, 'Farid',  1, NULL);

INSERT INTO enrollments (student_id, course_id, term, grade) VALUES
  (1, 1, '2024-fall',   91),
  (1, 4, '2024-fall',   78),
  (1, 2, '2025-spring', NULL),
  (2, 1, '2023-fall',   67),
  (2, 2, '2024-spring', 74),
  (2, 4, '2024-fall',   88),
  (3, 1, '2023-fall',   95),
  (3, 2, '2024-spring', 89),
  (3, 3, '2025-spring', NULL),
  (4, 2, '2023-spring', 58),
  (4, 3, '2024-fall',   81),
  (4, 5, '2025-spring', NULL),
  (5, 3, '2023-fall',   93),
  (5, 5, '2024-fall',   90);
-- Farid (6) is not enrolled in anything yet.
