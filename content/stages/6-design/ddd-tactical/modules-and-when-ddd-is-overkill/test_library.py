"""Lesson checks: python3 -B -m unittest -v test_library.py."""

import ast
from pathlib import Path
from typing import cast
import unittest

from catalog import rename_title
from lending import Loan


class LibraryTests(unittest.TestCase):
    def test_title_update(self) -> None:
        titles = {"book-7": "River Atls", "book-8": "Other"}
        self.assertEqual(rename_title(titles, "book-7", " River Atlas "), "River Atlas")
        self.assertEqual(titles, {"book-7": "River Atlas", "book-8": "Other"})

    def test_title_rejections_preserve_state(self) -> None:
        titles = {"book-7": "River Atlas"}
        before = dict(titles)
        with self.assertRaises(ValueError):
            rename_title(titles, "book-7", "   ")
        self.assertEqual(titles, before)
        with self.assertRaises(KeyError):
            rename_title(titles, "missing", "New title")
        self.assertEqual(titles, before)

    def test_renewal_sequence(self) -> None:
        original = Loan("loan-4", "book-7")
        once = original.renew()
        twice = once.renew()
        self.assertEqual((original.renewals, once.renewals, twice.renewals), (0, 1, 2))
        self.assertEqual((twice.loan_id, twice.book_id), ("loan-4", "book-7"))
        self.assertIsNot(original, once)
        with self.assertRaises(ValueError):
            twice.renew()
        self.assertEqual(twice.renewals, 2)

    def test_hold_rejections_preserve_state(self) -> None:
        for count in (0, 1, 2):
            with self.subTest(count=count):
                loan = Loan("loan-4", "book-7", count, True)
                with self.assertRaisesRegex(ValueError, "another reader is waiting"):
                    loan.renew()
                self.assertEqual((loan.renewals, loan.on_hold), (count, True))

    def test_invalid_construction(self) -> None:
        bad_counts: tuple[object, ...] = (-1, 3, 0.5, True, False, "1")
        for count in bad_counts:
            with self.subTest(count=count):
                with self.assertRaises(ValueError):
                    # cast permits deliberately invalid test input; it does not convert it.
                    Loan("loan-4", "book-7", cast(int, count))

    def test_valid_construction(self) -> None:
        for count in (0, 1, 2):
            with self.subTest(count=count):
                self.assertEqual(Loan("loan-4", "book-7", count).renewals, count)

    def test_module_dependencies(self) -> None:
        # This policy covers ordinary imports among these three flat example modules.
        names = {"catalog", "lending", "library_demo"}
        allowed = {("library_demo", "catalog"), ("library_demo", "lending")}
        actual: set[tuple[str, str]] = set()
        for source in sorted(names):
            path = Path(__file__).with_name(f"{source}.py")
            for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
                targets: list[str] = []
                if isinstance(node, ast.Import):
                    targets = [alias.name for alias in node.names]
                elif isinstance(node, ast.ImportFrom):
                    self.assertEqual(node.level, 0, "flat example expects absolute imports")
                    if node.module is not None:
                        targets = [node.module]
                for target in targets:
                    root = target.split(".")[0]
                    if root in names:
                        actual.add((source, root))
        self.assertEqual(sorted(actual - allowed), [], "forbidden module dependency")


if __name__ == "__main__":
    unittest.main()
