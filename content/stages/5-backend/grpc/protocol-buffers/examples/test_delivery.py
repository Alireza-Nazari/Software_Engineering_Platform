"""Run after generate.py: python -m unittest discover -s examples."""

import unittest

from debug_presence import effective_limit
from delivery_pb2 import Delivery, Parcel, PRIORITY_NORMAL
from google.protobuf.field_mask_pb2 import FieldMask
from validate_delivery import problems


def valid_delivery() -> Delivery:
    message = Delivery(
        delivery_id="D7", priority=PRIORITY_NORMAL,
        locker_id="L4", retry_limit=0,
    )
    message.parcels.add(sku="MUG", quantity=2)
    message.created_at.FromJsonString("2026-01-02T03:04:05Z")
    message.retention.FromSeconds(7200)
    return message


class DeliveryTests(unittest.TestCase):
    def test_last_destination_on_wire_wins(self) -> None:
        street = Delivery(street_address="S").SerializeToString()
        locker = Delivery(locker_id="L").SerializeToString()
        for payload, expected in [(street + locker, "locker_id"),
                                  (locker + street, "street_address")]:
            with self.subTest(expected=expected):
                self.assertEqual(Delivery.FromString(payload).WhichOneof("destination"), expected)

    def test_field_mask_requires_replacement_to_clear_labels(self) -> None:
        current = Delivery(labels=["fragile"])
        update = Delivery()
        mask = FieldMask(paths=["labels"])
        mask.MergeMessage(update, current)
        self.assertEqual(list(current.labels), ["fragile"])
        mask.MergeMessage(update, current, replace_repeated_field=True)
        self.assertEqual(list(current.labels), [])

    def test_fallback_uses_presence_after_parsing(self) -> None:
        for message, expected in [(Delivery(), 3), (Delivery(retry_limit=0), 0),
                                  (Delivery(retry_limit=5), 5)]:
            with self.subTest(expected=expected):
                received = Delivery.FromString(message.SerializeToString())
                self.assertEqual(effective_limit(received), expected)

    def test_complete_delivery_survives_round_trip(self) -> None:
        message = valid_delivery()
        received = Delivery.FromString(message.SerializeToString())
        self.assertEqual(message, received)
        self.assertIsNot(message, received)
        self.assertEqual(problems(received), [])

    def test_optional_zero_survives_and_clear_removes_presence(self) -> None:
        absent = Delivery.FromString(Delivery().SerializeToString())
        zero = Delivery.FromString(Delivery(retry_limit=0).SerializeToString())
        self.assertEqual(absent.retry_limit, zero.retry_limit)
        self.assertFalse(absent.HasField("retry_limit"))
        self.assertTrue(zero.HasField("retry_limit"))
        zero.ClearField("retry_limit")
        self.assertFalse(zero.HasField("retry_limit"))
        self.assertEqual(zero.SerializeToString(), b"")

    def test_implicit_false_has_no_presence(self) -> None:
        message = Delivery(insured=False)
        self.assertEqual(message.SerializeToString(), b"")
        with self.assertRaises(ValueError):
            message.HasField("insured")

    def test_selected_empty_destination_survives_round_trip(self) -> None:
        message = valid_delivery()
        message.street_address = "12 Oak St"
        message.locker_id = ""
        received = Delivery.FromString(message.SerializeToString())
        self.assertEqual(received.WhichOneof("destination"), "locker_id")
        self.assertTrue(received.HasField("locker_id"))
        self.assertFalse(received.HasField("street_address"))
        self.assertEqual(problems(received), ["destination is empty"])
        received.ClearField("destination")
        self.assertIsNone(received.WhichOneof("destination"))
        self.assertEqual(problems(received), ["destination is missing"])

    def test_repeated_values_keep_order_duplicates_and_owned_children(self) -> None:
        message = valid_delivery()
        message.labels.extend(["fragile", "cold", "fragile"])
        spare = Parcel(sku="BOX", quantity=1)
        message.parcels.append(spare)
        spare.quantity = 9
        received = Delivery.FromString(message.SerializeToString())
        self.assertEqual(list(received.labels), ["fragile", "cold", "fragile"])
        self.assertEqual(
            [(p.sku, p.quantity) for p in received.parcels],
            [("MUG", 2), ("BOX", 1)],
        )

    def test_unknown_priority_parses_but_fails_policy(self) -> None:
        message = valid_delivery()
        message.priority = 99  # type: ignore[assignment]
        received = Delivery.FromString(message.SerializeToString())
        self.assertEqual(received.priority, 99)
        self.assertEqual(problems(received), ["priority is unsupported"])

    def test_missing_id_priority_and_parcels(self) -> None:
        message = valid_delivery()
        for name in ("delivery_id", "priority", "parcels"):
            message.ClearField(name)
        self.assertEqual(problems(message), [
            "delivery_id is empty", "priority is unsupported",
            "parcels need a SKU and positive quantity",
        ])

    def test_invalid_parcels(self) -> None:
        for sku, quantity in [(" ", 2), ("MUG", 0)]:
            with self.subTest(sku=sku, quantity=quantity):
                message = valid_delivery()
                message.parcels[0].sku = sku
                message.parcels[0].quantity = quantity
                self.assertEqual(problems(message), [
                    "parcels need a SKU and positive quantity",
                ])

    def test_retry_policy_accepts_zero_and_rejects_six(self) -> None:
        message = valid_delivery()
        for limit in (0, 5):
            message.retry_limit = limit
            self.assertEqual(problems(message), [])
        message.retry_limit = 6
        self.assertEqual(problems(message), ["retry_limit exceeds 5"])

    def test_reading_timestamp_does_not_supply_it(self) -> None:
        message = valid_delivery()
        message.ClearField("created_at")
        self.assertEqual(message.created_at.ToJsonString(), "1970-01-01T00:00:00Z")
        self.assertEqual(problems(message), ["created_at is missing"])
        message.created_at.seconds = 0
        received = Delivery.FromString(message.SerializeToString())
        self.assertTrue(received.HasField("created_at"))
        self.assertEqual(problems(received), [])

    def test_invalid_timestamp(self) -> None:
        for seconds, nanos in [
            (0, -1), (0, 1_000_000_000),
            (-62_135_596_801, 0), (253_402_300_800, 0),
        ]:
            with self.subTest(seconds=seconds, nanos=nanos):
                message = valid_delivery()
                message.created_at.seconds = seconds
                message.created_at.nanos = nanos
                received = Delivery.FromString(message.SerializeToString())
                self.assertEqual(problems(received), ["created_at is invalid"])

    def test_retention_missing_malformed_and_policy_boundaries(self) -> None:
        week = 7 * 24 * 60 * 60
        cases = [
            (0, 1, []),
            (week, 0, []),
            (0, 0, ["retention must be positive and at most 7 days"]),
            (-1, 0, ["retention must be positive and at most 7 days"]),
            (week, 1, ["retention must be positive and at most 7 days"]),
            (1, -1, ["retention is invalid"]),
            (-1, 1, ["retention is invalid"]),
            (0, 1_000_000_000, ["retention is invalid"]),
            (315_576_000_001, 0, ["retention is invalid"]),
        ]
        for seconds, nanos, expected in cases:
            with self.subTest(seconds=seconds, nanos=nanos):
                message = valid_delivery()
                message.retention.seconds = seconds
                message.retention.nanos = nanos
                received = Delivery.FromString(message.SerializeToString())
                self.assertEqual(problems(received), expected)
        message = valid_delivery()
        message.ClearField("retention")
        self.assertEqual(problems(message), ["retention is missing"])


if __name__ == "__main__":
    unittest.main()
