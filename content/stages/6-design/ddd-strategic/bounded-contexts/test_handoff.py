"""Contract checks for the lesson's simplified, sequential handoff."""

from dataclasses import asdict, replace
import unittest

from handoff import PickRequest, SalesOrder, Work, accept, request_picking


class HandoffTests(unittest.TestCase):
    def test_paid_purchase_creates_queued_work_without_changing_sales(self) -> None:
        sale = SalesOrder("O-17", (2, 1), "paid")
        records: dict[str, Work] = {}
        work = accept(request_picking(sale), records)
        self.assertEqual(work, Work("O-17", 3, "queued"))
        self.assertIs(records["O-17"], work)
        self.assertEqual(sale, SalesOrder("O-17", (2, 1), "paid"))

    def test_request_exposes_only_agreed_identity_and_units(self) -> None:
        request = request_picking(SalesOrder(" O-18 ", (1, 4), "paid"))
        self.assertEqual(asdict(request), {"source_order_id": " O-18 ", "units": 5})

    def test_sales_rejects_ineligible_or_invalid_orders_before_work_exists(self) -> None:
        orders = (
            SalesOrder("O-17", (1,), "draft"),
            SalesOrder("O-17", (1,), "cancelled"),
            SalesOrder(" ", (1,), "paid"),
            SalesOrder("O-17", (), "paid"),
            SalesOrder("O-17", (0, 3), "paid"),
            SalesOrder("O-17", (-1, 3), "paid"),
        )
        for sale in orders:
            with self.subTest(sale=sale):
                records: dict[str, Work] = {}
                with self.assertRaises(ValueError):
                    accept(request_picking(sale), records)
                self.assertEqual(records, {})

    def test_retry_preserves_packing_and_unrelated_work(self) -> None:
        records = {"O-99": Work("O-99", 2, "queued")}
        request = request_picking(SalesOrder("O-17", (2, 1), "paid"))
        initial = accept(request, records)
        for status in ("queued", "packed", "shipped"):
            with self.subTest(status=status):
                progressed = replace(initial, status=status)
                records["O-17"] = progressed
                self.assertIs(accept(request, records), progressed)
                self.assertEqual(records, {"O-17": progressed, "O-99": Work("O-99", 2)})

    def test_changed_request_does_not_overwrite_existing_work(self) -> None:
        previous = Work("O-17", 3, "packed")
        records = {"O-17": previous}
        with self.assertRaises(ValueError):
            accept(PickRequest("O-17", 4), records)
        self.assertEqual(records, {"O-17": previous})
        self.assertIs(records["O-17"], previous)

    def test_receiver_rejects_invalid_requests_without_writes(self) -> None:
        for request in (PickRequest("", 3), PickRequest(" ", 3),
                        PickRequest("O-18", 0), PickRequest("O-18", -1)):
            with self.subTest(request=request):
                records = {"O-17": Work("O-17", 3, "packed")}
                with self.assertRaises(ValueError):
                    accept(request, records)
                self.assertEqual(records, {"O-17": Work("O-17", 3, "packed")})


if __name__ == "__main__":
    unittest.main()
