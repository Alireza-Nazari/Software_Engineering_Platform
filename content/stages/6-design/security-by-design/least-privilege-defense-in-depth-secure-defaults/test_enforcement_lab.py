"""Check that rejected or failed decisions never reach the protected read."""

import unittest

from enforcement_lab import read_if_allowed


class EnforcementTests(unittest.TestCase):
    def test_allowed_read_happens_once_after_lookup(self) -> None:
        calls: list[str] = []

        def lookup() -> object:
            calls.append("lookup")
            return True

        def read() -> str:
            calls.append("read")
            return "private report"

        self.assertEqual(read_if_allowed(lookup, read), "private report")
        self.assertEqual(calls, ["lookup", "read"])

    def test_denials_and_invalid_values_never_read(self) -> None:
        for decision in (False, None, 1, 0, "true", "false", "", [True]):
            with self.subTest(decision=decision):
                calls: list[str] = []

                def lookup() -> object:
                    calls.append("lookup")
                    return decision

                def read() -> str:
                    calls.append("read")
                    return "private report"

                with self.assertRaises(PermissionError):
                    read_if_allowed(lookup, read)
                self.assertEqual(calls, ["lookup"])

    def test_lookup_errors_propagate_without_reading(self) -> None:
        for error in (TimeoutError("late"), RuntimeError("broken policy")):
            with self.subTest(error=type(error).__name__):
                calls: list[str] = []

                def lookup() -> object:
                    calls.append("lookup")
                    raise error

                def read() -> str:
                    calls.append("read")
                    return "private report"

                with self.assertRaises(type(error)) as caught:
                    read_if_allowed(lookup, read)
                self.assertIs(caught.exception, error)
                self.assertEqual(calls, ["lookup"])

    def test_read_error_propagates_without_retry(self) -> None:
        calls: list[str] = []
        error = OSError("storage unavailable")

        def lookup() -> object:
            calls.append("lookup")
            return True

        def read() -> str:
            calls.append("read")
            raise error

        with self.assertRaises(OSError) as caught:
            read_if_allowed(lookup, read)
        self.assertIs(caught.exception, error)
        self.assertEqual(calls, ["lookup", "read"])


if __name__ == "__main__":
    unittest.main()
