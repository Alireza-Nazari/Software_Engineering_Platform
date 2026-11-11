"""Run with python3 -B test_order_store.py from this directory."""

from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Barrier
import unittest

from order_store import open_store, place_order


class OrderStoreTests(unittest.TestCase):
    def test_retry_and_mismatch_preserve_one_order(self) -> None:
        db = open_store()
        self.addCleanup(db.close)
        first = place_order(db, "alice", "A7", 2)
        self.assertEqual(first, (201, '{"order_id":1}'))
        self.assertEqual(place_order(db, "alice", "A7", 2), first)
        self.assertEqual(place_order(db, "alice", "A7", 3)[0], 409)
        self.assertEqual(place_order(db, "alice", "A7", 2), first)
        self.assertEqual(db.execute("SELECT COUNT(*) FROM orders").fetchone()[0], 1)

    def test_new_intentions_and_accounts_are_independent(self) -> None:
        db = open_store()
        self.addCleanup(db.close)
        first = place_order(db, "alice", "A7", 2)
        second = place_order(db, "alice", "A8", 2)
        third = place_order(db, "bob", "A7", 3)
        self.assertEqual([first[0], second[0], third[0]], [201, 201, 201])
        self.assertEqual(len({first[1], second[1], third[1]}), 3)

    def test_rollback_removes_both_tentative_changes(self) -> None:
        db = open_store()
        self.addCleanup(db.close)
        with self.assertRaises(RuntimeError):
            place_order(db, "alice", "A7", 2, fail_before_commit=True)
        self.assertFalse(db.in_transaction)
        self.assertEqual(db.execute("SELECT COUNT(*) FROM orders").fetchone()[0], 0)
        self.assertEqual(db.execute("SELECT COUNT(*) FROM results").fetchone()[0], 0)
        self.assertEqual(place_order(db, "alice", "A7", 2), (201, '{"order_id":1}'))

    def test_invalid_request_does_not_consume_key(self) -> None:
        db = open_store()
        self.addCleanup(db.close)
        for key, quantity in (("", 2), ("x" * 129, 2), ("A7", 0)):
            self.assertEqual(place_order(db, "alice", key, quantity)[0], 400)
        self.assertEqual(db.execute("SELECT COUNT(*) FROM results").fetchone()[0], 0)
        self.assertEqual(place_order(db, "alice", "A7", 2)[0], 201)

    def test_lost_reply_replays_after_reopen(self) -> None:
        with TemporaryDirectory(dir=Path(__file__).parent) as directory:
            path = str(Path(directory) / "orders.sqlite")
            db = open_store(path)
            first = place_order(db, "alice", "A7", 2)
            db.close()  # The client did not receive first; the committed record remains.
            db = open_store(path)
            try:
                self.assertEqual(place_order(db, "alice", "A7", 2), first)
                self.assertEqual(db.execute("SELECT COUNT(*) FROM orders").fetchone()[0], 1)
            finally:
                db.close()

    def test_two_connections_produce_one_order(self) -> None:
        with TemporaryDirectory(dir=Path(__file__).parent) as directory:
            path = str(Path(directory) / "orders.sqlite")
            setup = open_store(path)
            setup.close()
            barrier = Barrier(2)

            def attempt() -> tuple[int, str]:
                db = open_store(path)
                try:
                    barrier.wait(timeout=5)
                    return place_order(db, "alice", "A7", 2)
                finally:
                    db.close()

            with ThreadPoolExecutor(max_workers=2) as pool:
                futures = [pool.submit(attempt) for _ in range(2)]
                responses = [future.result(timeout=10) for future in futures]
            self.assertEqual(responses, [(201, '{"order_id":1}')] * 2)
            db = open_store(path)
            try:
                self.assertEqual(db.execute("SELECT COUNT(*) FROM orders").fetchone()[0], 1)
                self.assertEqual(db.execute("SELECT COUNT(*) FROM results").fetchone()[0], 1)
            finally:
                db.close()


if __name__ == "__main__":
    unittest.main()
