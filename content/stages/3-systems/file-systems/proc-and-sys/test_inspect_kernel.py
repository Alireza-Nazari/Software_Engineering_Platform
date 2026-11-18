"""Portable checks for the complete collector; no Linux mounts are required."""

import contextlib
import io
import tempfile
import unittest
from collections.abc import Callable
from pathlib import Path

from inspect_kernel import parse_fields, read_demo, read_live, report


STATUS = "/proc/self/status"
MTU = "/sys/class/net/lo/mtu"


def capture_report(reader: Callable[[str], str]) -> list[str]:
    output = io.StringIO()
    with contextlib.redirect_stdout(output):
        report(reader)
    return output.getvalue().splitlines()


class CollectorTests(unittest.TestCase):
    def test_non_utf8_name_does_not_hide_numeric_fields(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "status"
            path.write_bytes(b"Name:\tworker\xff\nThreads:\t3\n")
            self.assertEqual(parse_fields(read_live(str(path)))["Threads"], "3")

    def test_non_utf8_metric_is_invalid(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "mtu"
            path.write_bytes(b"15\xff0\n")
            fixtures = {STATUS: "Threads: 3\n", MTU: read_live(str(path))}
            self.assertEqual(capture_report(fixtures.__getitem__), [
                "process threads: 3", "loopback MTU: invalid",
            ])

    def test_demo(self) -> None:
        self.assertEqual(capture_report(read_demo), [
            "process threads: 3", "loopback MTU: 65536 bytes",
        ])

    def test_reads_each_source_once(self) -> None:
        calls = []

        def reader(path: str) -> str:
            calls.append(path)
            return read_demo(path)

        capture_report(reader)
        self.assertEqual(calls, [STATUS, MTU])

    def test_missing_thread_field_is_unknown(self) -> None:
        for text in ("", "Name: worker\n", "unstructured text\n"):
            with self.subTest(text=text):
                fixtures = {STATUS: text, MTU: "1500\n"}
                self.assertEqual(capture_report(fixtures.__getitem__), [
                    "process threads: unknown", "loopback MTU: 1500 bytes",
                ])

    def test_bad_numbers_do_not_become_measurements(self) -> None:
        for value in ("", "many", "-1", "+3", "1_000", "3.0", "٣", "1 2"):
            with self.subTest(value=value):
                fixtures = {STATUS: f"Threads: {value}\n", MTU: value + "\n"}
                self.assertEqual(capture_report(fixtures.__getitem__), [
                    "process threads: invalid", "loopback MTU: invalid",
                ])

    def test_numeric_format_is_separate_from_health_policy(self) -> None:
        # A synthetic zero is still an observed number, not a read failure.
        fixtures = {STATUS: "Threads: 0\n", MTU: "0\n"}
        self.assertEqual(capture_report(fixtures.__getitem__), [
            "process threads: 0", "loopback MTU: 0 bytes",
        ])

    def test_bad_thread_count_does_not_prevent_mtu_collection(self) -> None:
        fixtures = {STATUS: "Threads: broken\n", MTU: "1500\n"}
        self.assertEqual(capture_report(fixtures.__getitem__), [
            "process threads: invalid", "loopback MTU: 1500 bytes",
        ])

    def test_read_failures_are_independent(self) -> None:
        for path in (STATUS, MTU):
            for error, outcome in (
                (FileNotFoundError, "missing"),
                (PermissionError, "denied"),
                (OSError, "unavailable"),
            ):
                with self.subTest(path=path, error=error.__name__):
                    def reader(source: str) -> str:
                        if source == path:
                            raise error(source)
                        return read_demo(source)

                    expected = ["process threads: 3", "loopback MTU: 65536 bytes"]
                    if path == STATUS:
                        expected[0] = "process threads: " + outcome
                    else:
                        expected[1] = "loopback MTU: " + outcome
                    self.assertEqual(capture_report(reader), expected)

    def test_programming_errors_remain_visible(self) -> None:
        def broken_reader(path: str) -> str:
            raise ValueError("broken reader")

        with self.assertRaisesRegex(ValueError, "broken reader"):
            capture_report(broken_reader)


if __name__ == "__main__":
    unittest.main()
