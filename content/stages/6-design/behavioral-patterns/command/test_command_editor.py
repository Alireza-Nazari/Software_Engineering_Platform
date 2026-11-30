"""Regression checks: run with the unittest discover command in the lesson."""

import unittest

from command_editor import Document, History, Rename


class EditorHistoryTests(unittest.TestCase):
    def test_waiting_request_captures_execution_time(self) -> None:
        document = Document("Draft")
        command = Rename(document, "Review")
        self.assertEqual(document.title, "Draft")
        document.rename("Corrected draft")
        history = History()
        history.submit(command)
        self.assertEqual((document.title, history.depths()), ("Review", (1, 0)))
        self.assertTrue(history.undo())
        self.assertEqual(document.title, "Corrected draft")

    def test_empty_history_and_full_round_trip(self) -> None:
        document = Document("Draft")
        history = History()
        self.assertFalse(history.undo())
        self.assertFalse(history.redo())
        history.submit(Rename(document, "Review"))
        history.submit(Rename(document, "Ready"))
        for expected, depths in (("Review", (1, 1)), ("Draft", (0, 2))):
            self.assertTrue(history.undo())
            self.assertEqual((document.title, history.depths()), (expected, depths))
        for expected, depths in (("Review", (1, 1)), ("Ready", (2, 0))):
            self.assertTrue(history.redo())
            self.assertEqual((document.title, history.depths()), (expected, depths))
        self.assertFalse(history.redo())

    def test_rejection_preserves_redo_until_new_success(self) -> None:
        document = Document("Draft")
        history = History()
        history.submit(Rename(document, "Review"))
        history.undo()
        with self.assertRaises(ValueError):
            history.submit(Rename(document, " "))
        self.assertEqual((document.title, history.depths()), ("Draft", (0, 1)))
        self.assertTrue(history.redo())
        self.assertEqual(document.title, "Review")
        history.undo()
        history.submit(Rename(document, "Published"))
        self.assertEqual((document.title, history.depths()), ("Published", (1, 0)))
        self.assertFalse(history.redo())
        history.undo()
        self.assertEqual(document.title, "Draft")

    def test_failed_undo_keeps_entry_for_retry(self) -> None:
        document = Document("Draft")
        history = History()
        history.submit(Rename(document, "Review"))
        document.rename("Outside edit")
        with self.assertRaisesRegex(RuntimeError, "changed before undo"):
            history.undo()
        self.assertEqual((document.title, history.depths()), ("Outside edit", (1, 0)))
        document.rename("Review")  # Restore the expected state before retrying.
        self.assertTrue(history.undo())
        self.assertEqual((document.title, history.depths()), ("Draft", (0, 1)))

    def test_failed_redo_keeps_entry_for_retry(self) -> None:
        document = Document("Draft")
        history = History()
        history.submit(Rename(document, "Review"))
        history.undo()
        document.rename("Outside edit")
        with self.assertRaisesRegex(RuntimeError, "changed before redo"):
            history.redo()
        self.assertEqual((document.title, history.depths()), ("Outside edit", (0, 1)))
        document.rename("Draft")
        self.assertTrue(history.redo())
        self.assertEqual((document.title, history.depths()), ("Review", (1, 0)))

    def test_lifecycle_rejects_duplicate_calls_without_losing_snapshot(self) -> None:
        document = Document("Draft")
        command = Rename(document, "Review")
        with self.assertRaises(RuntimeError):
            command.undo()
        command.execute()
        with self.assertRaises(RuntimeError):
            command.execute()
        command.undo()
        self.assertEqual(document.title, "Draft")
        with self.assertRaises(RuntimeError):
            command.undo()
        command.execute()
        self.assertEqual(document.title, "Review")

    def test_receiver_validates_before_mutation(self) -> None:
        with self.assertRaises(ValueError):
            Document(" ")
        document = Document("Draft")
        with self.assertRaises(ValueError):
            document.rename("\t")
        self.assertEqual(document.title, "Draft")
        command = Rename(document, " ")
        with self.assertRaises(ValueError):
            command.execute()
        with self.assertRaises(RuntimeError):
            command.undo()
        self.assertEqual(document.title, "Draft")


if __name__ == "__main__":
    unittest.main()
