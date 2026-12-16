"""Regression checks for the lesson's collector, rule, and command-line gate."""

from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

from fitness_check import collect_sources, inspect_sources


CHECKER = Path(__file__).with_name("fitness_check.py")


def run_checker(*arguments: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, "-B", str(CHECKER), *arguments],
        capture_output=True, text=True, check=False,
    )


class FitnessCheckTests(unittest.TestCase):
    def test_import_syntax_and_actionable_locations(self) -> None:
        sources = {
            "domain/pricing.py": (
                "# import infrastructure.fake\n"
                "import infrastructure_tools\n"
                "import infrastructure.db as store\n"
                "def price():\n    from infrastructure import cache\n"
            ),
            "infrastructure/db.py": "import infrastructure.driver\n",
        }
        self.assertEqual(inspect_sources(sources), [
            "domain/pricing.py:3 imports infrastructure.db",
            "domain/pricing.py:5 imports infrastructure",
        ])

    def test_unsupported_or_absent_evidence_cannot_pass(self) -> None:
        with self.assertRaises(ValueError):
            inspect_sources({})
        with self.assertRaises(ValueError):
            inspect_sources({"domain/pricing.py": "from . import rules"})
        with self.assertRaises(SyntaxError):
            inspect_sources({"domain/pricing.py": "def broken("})

    def test_cli_pass_fail_and_error_statuses(self) -> None:
        with TemporaryDirectory() as directory:
            root = Path(directory)
            domain = root / "domain"
            domain.mkdir()
            source = domain / "pricing.py"
            source.write_text("from decimal import Decimal\n", encoding="utf-8")
            result = run_checker(directory)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(result.stdout, "PASS: checked 1 domain Python file(s)\n")
            source.write_text("import infrastructure.db\n", encoding="utf-8")
            result = run_checker(directory)
            self.assertEqual(result.returncode, 1, result.stderr)
            self.assertEqual(result.stdout, "FAIL: domain/pricing.py:1 imports infrastructure.db\n")
            source.unlink()
            result = run_checker(directory)
            self.assertEqual(result.returncode, 2, result.stderr)
            self.assertEqual(result.stdout, "ERROR: no domain Python files were checked\n")
            domain.rmdir()
            self.assertEqual(run_checker(directory).returncode, 2)

    def test_python_source_encodings_preserve_violations(self) -> None:
        cases = [
            (b"\xef\xbb\xbfimport infrastructure.db\n", 1),
            (b"# coding: latin-1\n# caf\xe9\nimport infrastructure.db\n", 3),
        ]
        with TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "domain").mkdir()
            for source, line in cases:
                with self.subTest(line=line):
                    (root / "domain/pricing.py").write_bytes(source)
                    self.assertEqual(inspect_sources(collect_sources(root)), [
                        f"domain/pricing.py:{line} imports infrastructure.db",
                    ])
                    self.assertEqual(run_checker(directory).returncode, 1)

    def test_invalid_encoding_is_an_error(self) -> None:
        with TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "domain").mkdir()
            (root / "domain/pricing.py").write_bytes(b"# coding: unknown-codec\n")
            result = run_checker(directory)
            self.assertEqual(result.returncode, 2)
            self.assertTrue(result.stdout.startswith("ERROR:"))

    def test_demo_cannot_replace_a_requested_project_check(self) -> None:
        self.assertEqual(run_checker("--demo").returncode, 0)
        with TemporaryDirectory() as directory:
            result = run_checker(directory, "--demo")
            self.assertEqual(result.returncode, 2)
            self.assertNotIn("clean: PASS", result.stdout)
        self.assertEqual(run_checker().returncode, 2)


if __name__ == "__main__":
    unittest.main()
