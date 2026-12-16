"""Regression tests for the lesson's real SQLite read, using no external services."""

import sqlite3
import unittest

from boundary_lab import read_document


class BoundaryReadTests(unittest.TestCase):
    def setUp(self) -> None:
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.db.executescript(
            "CREATE TABLE documents(id TEXT PRIMARY KEY, tenant TEXT NOT NULL, body TEXT NOT NULL);"
            "CREATE TABLE memberships(user TEXT NOT NULL, tenant TEXT NOT NULL, PRIMARY KEY(user, tenant));"
            "INSERT INTO documents VALUES ('d1', 'red', 'Red report'),"
            "('d2', 'blue', 'Blue report'), ('empty', 'red', ''), ('word', 'red', 'DENIED');"
            "INSERT INTO memberships VALUES ('mira', 'red'), ('leo', 'blue');"
        )

    def test_allowed_reads_for_both_tenants(self) -> None:
        self.assertEqual(read_document(self.db, "mira", "d1"), "Red report")
        self.assertEqual(read_document(self.db, "leo", "d2"), "Blue report")

    def test_other_users_memberships_do_not_grant_access(self) -> None:
        self.assertIsNone(read_document(self.db, "mira", "d2"))
        self.assertIsNone(read_document(self.db, "leo", "d1"))

    def test_missing_evidence_denies(self) -> None:
        self.assertIsNone(read_document(self.db, None, "d1"))
        self.assertIsNone(read_document(self.db, "unknown", "d1"))
        self.assertIsNone(read_document(self.db, "mira", "missing"))

    def test_empty_and_denial_word_are_content(self) -> None:
        self.assertEqual(read_document(self.db, "mira", "empty"), "")
        self.assertEqual(read_document(self.db, "mira", "word"), "DENIED")

    def test_multiple_memberships(self) -> None:
        self.db.execute("INSERT INTO memberships VALUES (?, ?)", ("mira", "blue"))
        self.assertEqual(read_document(self.db, "mira", "d2"), "Blue report")

    def test_revocation_and_transfer_affect_the_next_read(self) -> None:
        self.assertEqual(read_document(self.db, "mira", "d1"), "Red report")
        self.db.execute("DELETE FROM memberships WHERE user = ?", ("mira",))
        self.assertIsNone(read_document(self.db, "mira", "d1"))
        self.db.execute("INSERT INTO memberships VALUES (?, ?)", ("mira", "red"))
        self.db.execute("UPDATE documents SET tenant = ? WHERE id = ?", ("blue", "d1"))
        self.assertIsNone(read_document(self.db, "mira", "d1"))
        self.assertEqual(read_document(self.db, "leo", "d1"), "Red report")

    def test_sql_shaped_id_is_only_a_value(self) -> None:
        self.assertIsNone(read_document(self.db, "mira", "d2' OR 1=1 --"))
        self.assertEqual(read_document(self.db, "mira", "d1"), "Red report")

    def test_unavailable_membership_evidence_stops_the_read(self) -> None:
        self.db.execute("DROP TABLE memberships")
        with self.assertRaises(sqlite3.OperationalError):
            read_document(self.db, "mira", "d1")


if __name__ == "__main__":
    unittest.main()
