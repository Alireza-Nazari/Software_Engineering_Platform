"""Behavioral checks for the sequential lesson model, not a deployment test."""

import unittest

from login_guard import LoginGuard, Reply, Window


class LoginGuardTests(unittest.TestCase):
    def test_rotating_sources_cannot_reset_account_capacity(self) -> None:
        guard = LoginGuard({"mira": "real-record"})
        calls: list[str] = []

        def reject(record: str) -> bool:
            calls.append(record)
            return False

        replies = [guard.attempt("mira", source, 0, reject) for source in ("a", "b", "c")]
        self.assertEqual([r.status for r in replies], [400, 400, 429])
        self.assertEqual(calls, ["real-record", "real-record"])
        self.assertEqual(replies[-1].retry_after, 10)

    def test_rotating_accounts_cannot_reset_source_capacity(self) -> None:
        guard = LoginGuard({})
        replies = [
            guard.attempt(identifier, "source", 0, lambda record: False)
            for identifier in ("a", "b", "c", "d")
        ]
        self.assertEqual([r.status for r in replies], [400, 400, 400, 429])
        self.assertNotIn("d", guard.accounts.records)

    def test_missing_and_wrong_password_have_equal_public_behavior(self) -> None:
        observed: list[list[Reply]] = []
        work: list[list[str]] = []
        for identifier in ("mira", "missing"):
            guard = LoginGuard({"mira": "real-record"})
            calls: list[str] = []

            def reject(record: str) -> bool:
                calls.append(record)
                return False

            observed.append([
                guard.attempt(identifier, source, now, reject)
                for source, now in (("a", 0), ("b", 1), ("c", 2), ("a", 10))
            ])
            work.append(calls)
        self.assertEqual(observed[0], observed[1])
        self.assertEqual(work[0], ["real-record"] * 3)
        self.assertEqual(work[1], ["dummy-record"] * 3)

    def test_dummy_match_cannot_authenticate_missing_user(self) -> None:
        guard = LoginGuard({"mira": "real-record"})
        self.assertEqual(guard.attempt("missing", "a", 0, lambda record: True).status, 400)
        self.assertEqual(guard.attempt("mira", "b", 0, lambda record: True).status, 200)

    def test_success_does_not_erase_source_admission_budget(self) -> None:
        guard = LoginGuard({"mira": "real-record"})
        first = guard.attempt("unknown-a", "a", 0, lambda record: False)
        success = guard.attempt("mira", "a", 1, lambda record: True)
        third = guard.attempt("unknown-b", "a", 2, lambda record: False)
        denied = guard.attempt("unknown-c", "a", 3, lambda record: False)
        self.assertEqual([r.status for r in (first, success, third, denied)], [400, 200, 400, 429])

    def test_account_denial_still_consumes_source_capacity(self) -> None:
        guard = LoginGuard({})
        guard.attempt("target", "other-a", 0, lambda record: False)
        guard.attempt("target", "other-b", 0, lambda record: False)
        for _ in range(3):
            self.assertEqual(guard.attempt("target", "new-source", 1, lambda record: False).status, 429)
        self.assertEqual(guard.sources.records["new-source"], (3, 11))
        self.assertEqual(guard.attempt("fresh", "new-source", 2, lambda record: False).status, 429)
        self.assertNotIn("fresh", guard.accounts.records)

    def test_boundary_and_independent_keys(self) -> None:
        window = Window(1, 10)
        self.assertEqual(window.take("a", 3), (True, 0))
        self.assertEqual(window.take("a", 9), (False, 4))
        self.assertEqual(window.take("b", 9), (True, 0))
        self.assertEqual(window.take("a", 12), (False, 1))
        self.assertEqual(window.take("a", 13), (True, 0))
        self.assertEqual(window.take("b", 13), (False, 6))


if __name__ == "__main__":
    unittest.main()
