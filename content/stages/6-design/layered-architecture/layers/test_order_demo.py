"""Regression checks for the lesson's shared workflow and SQLite boundary."""

import sqlite3
import unittest

from order_demo import (
    Order,
    OrderStorageError,
    PlaceOrder,
    QuantityError,
    SqliteOrders,
    batch_order,
    post_order,
)


class OrderBoundaryTests(unittest.TestCase):
    def test_both_callers_reject_before_storage(self) -> None:
        saved: list[Order] = []
        service = PlaceOrder(saved.append)
        for quantity in (-1, 0, 11):
            with self.subTest(quantity=quantity):
                self.assertEqual(post_order({"quantity": str(quantity)}, service)[0], 422)
                with self.assertRaises(QuantityError):
                    batch_order(quantity, service)
        self.assertEqual(saved, [])

    def test_presentation_parsing_prevents_writes(self) -> None:
        saved: list[Order] = []
        service = PlaceOrder(saved.append)
        for form in ({}, {"quantity": "two"}, {"quantity": "2.5"}):
            self.assertEqual(post_order(form, service), (400, "quantity must be an integer"))
        self.assertEqual(saved, [])

    def test_success_and_storage_failure_have_different_results(self) -> None:
        saved: list[Order] = []
        service = PlaceOrder(saved.append)
        self.assertEqual(post_order({"quantity": "1"}, service), (201, "total_cents=250"))
        self.assertEqual(batch_order(10, service), "batch total_cents=2500")
        self.assertEqual(saved, [Order(1, 250), Order(10, 2500)])

        def unavailable(order: Order) -> None:
            raise OrderStorageError("private storage details")

        broken = PlaceOrder(unavailable)
        self.assertEqual(post_order({"quantity": "2"}, broken), (500, "order could not be saved"))
        with self.assertRaises(OrderStorageError):
            batch_order(2, broken)

    def test_sqlite_save_commits_and_failed_save_rolls_back(self) -> None:
        connection = sqlite3.connect(":memory:", autocommit=False)
        try:
            connection.execute(
                "CREATE TABLE orders ("
                "quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 10), "
                "total_cents INTEGER NOT NULL CHECK(total_cents >= 0))"
            )
            connection.commit()
            store = SqliteOrders(connection)
            PlaceOrder(store.save).execute(2)
            connection.rollback()  # A merely visible, uncommitted row would disappear.
            self.assertEqual(connection.execute("SELECT * FROM orders").fetchall(), [(2, 500)])

            # Bypass the application to exercise the database's independent constraint.
            with self.assertRaises(OrderStorageError) as caught:
                store.save(Order(11, 2750))
            self.assertIsInstance(caught.exception.__cause__, sqlite3.IntegrityError)
            self.assertEqual(connection.execute("SELECT * FROM orders").fetchall(), [(2, 500)])

            PlaceOrder(store.save).execute(3)
            connection.rollback()
            self.assertEqual(
                connection.execute("SELECT * FROM orders ORDER BY rowid").fetchall(),
                [(2, 500), (3, 750)],
            )
        finally:
            connection.close()

    def test_driver_error_is_translated_without_leaking_details(self) -> None:
        connection = sqlite3.connect(":memory:", autocommit=False)
        try:
            store = SqliteOrders(connection)
            with self.assertRaises(OrderStorageError) as caught:
                store.save(Order(2, 500))  # There is deliberately no orders table.
            self.assertIsInstance(caught.exception.__cause__, sqlite3.OperationalError)
            self.assertEqual(
                post_order({"quantity": "2"}, PlaceOrder(store.save)),
                (500, "order could not be saved"),
            )
        finally:
            connection.close()


if __name__ == "__main__":
    unittest.main()
