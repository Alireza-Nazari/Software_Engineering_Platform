"""Public behavior checks for both dispatch implementations."""

import unittest

from dispatch import Dispatch, LegacyDispatch


class DispatchContractTests(unittest.TestCase):
    def test_block_boundaries(self) -> None:
        for implementation in (LegacyDispatch, Dispatch):
            for weight, expected in ((0, 0), (1, 35), (99, 35), (100, 35), (101, 70)):
                with self.subTest(implementation=implementation.__name__, weight=weight):
                    self.assertEqual(implementation("Mina", weight, 35).delivery_cents(), expected)

    def test_repeated_queries_and_updates(self) -> None:
        for implementation in (LegacyDispatch, Dispatch):
            dispatch = implementation("Mina", 250, 35)
            self.assertEqual(dispatch.delivery_cents(), 105)
            self.assertEqual(dispatch.delivery_cents(), 105)
            dispatch.reweigh(100)
            self.assertEqual(dispatch.delivery_cents(), 35)
            self.assertEqual(dispatch.label(), "To: Mina | 35 cents")

    def test_independent_dispatches(self) -> None:
        for implementation in (LegacyDispatch, Dispatch):
            first = implementation("Mina", 250, 35)
            second = implementation("Jo", 250, 35)
            first.reweigh(0)
            self.assertEqual(first.delivery_cents(), 0)
            self.assertEqual(second.delivery_cents(), 105)

    def test_constructor_errors(self) -> None:
        for implementation in (LegacyDispatch, Dispatch):
            with self.assertRaisesRegex(ValueError, "^weight must be nonnegative$"):
                implementation("Mina", -1, 35)
            with self.assertRaisesRegex(ValueError, "^rate must be nonnegative$"):
                implementation("Mina", 100, -1)

    def test_rejected_update_preserves_state(self) -> None:
        for implementation in (LegacyDispatch, Dispatch):
            dispatch = implementation("Mina", 250, 35)
            with self.assertRaisesRegex(ValueError, "^weight must be nonnegative$"):
                dispatch.reweigh(-1)
            self.assertEqual(dispatch.label(), "To: Mina | 105 cents")

    def test_zero_rate_and_recipient_change(self) -> None:
        for implementation in (LegacyDispatch, Dispatch):
            dispatch = implementation("Mina", 250, 0)
            dispatch.recipient = "Jo"
            self.assertEqual(dispatch.label(), "To: Jo | 0 cents")


if __name__ == "__main__":
    unittest.main()
