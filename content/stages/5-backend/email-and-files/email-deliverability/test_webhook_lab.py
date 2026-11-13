"""Run with python3 -B -m unittest -v test_webhook_lab.py."""

import json
import sqlite3
import unittest

from webhook_lab import connect, fixture, handle, may_send, receive, signature


class BoundaryTests(unittest.TestCase):
    def setUp(self) -> None:
        self.db = connect()
        self.secret = b"test-secret"
        self.now = 1_800_000_000

    def tearDown(self) -> None:
        self.db.close()

    def submit(self, event_id: str, kind: str) -> str:
        raw = fixture(event_id, kind)
        return receive(
            self.db, raw, self.now, signature(raw, self.now, self.secret),
            self.secret, self.now,
        )

    def count(self) -> int:
        return int(self.db.execute("SELECT COUNT(*) FROM events").fetchone()[0])

    def test_duplicate_and_late_delivery(self) -> None:
        self.assertEqual(self.submit("e2", "hard_bounce"), "recorded")
        self.assertEqual(self.submit("e2", "hard_bounce"), "duplicate")
        self.submit("e1", "delivered")
        self.assertEqual(self.count(), 2)
        self.assertFalse(may_send(self.db, "ada@example.test"))
        self.assertTrue(may_send(self.db, "other@example.test"))

    def test_tampered_body_has_no_effect(self) -> None:
        original = fixture("e1", "delivered")
        changed = fixture("e1", "hard_bounce")
        with self.assertRaisesRegex(ValueError, "bad signature"):
            receive(self.db, changed, self.now,
                    signature(original, self.now, self.secret), self.secret, self.now)
        self.assertEqual(self.count(), 0)
        self.assertTrue(may_send(self.db, "ada@example.test"))

    def test_stale_request(self) -> None:
        raw = fixture("e1", "complaint")
        old = self.now - 301
        with self.assertRaisesRegex(ValueError, "stale request"):
            receive(self.db, raw, old, signature(raw, old, self.secret), self.secret, self.now)
        self.assertEqual(self.count(), 0)

    def test_unknown_recipient_cannot_be_suppressed(self) -> None:
        event = json.loads(fixture("e1", "complaint"))
        event["recipient"] = "other@example.test"
        raw = json.dumps(event).encode()
        result = receive(self.db, raw, self.now,
                         signature(raw, self.now, self.secret), self.secret, self.now)
        self.assertEqual(result, "quarantined")
        self.assertEqual(self.count(), 0)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM quarantine").fetchone()[0], 1)
        self.assertTrue(may_send(self.db, "other@example.test"))

    def test_transaction_rolls_back_event_when_effect_fails(self) -> None:
        self.db.execute("""
            CREATE TRIGGER fail_suppression BEFORE INSERT ON suppressed
            BEGIN SELECT RAISE(ABORT, 'simulated storage failure'); END;
        """)
        with self.assertRaises(sqlite3.IntegrityError):
            self.submit("e1", "hard_bounce")
        self.assertEqual(self.count(), 0)
        self.db.execute("DROP TRIGGER fail_suppression")
        self.assertEqual(self.submit("e1", "hard_bounce"), "recorded")
        self.assertFalse(may_send(self.db, "ada@example.test"))

    def test_conflicting_event_identity_is_rejected(self) -> None:
        self.submit("e1", "delivered")
        with self.assertRaisesRegex(ValueError, "event ID reused"):
            self.submit("e1", "complaint")
        self.assertEqual(self.count(), 1)
        self.assertTrue(may_send(self.db, "ada@example.test"))

    def test_unknown_kind_and_complaint(self) -> None:
        self.submit("e1", "future_provider_kind")
        self.assertTrue(may_send(self.db, "ada@example.test"))
        self.submit("e2", "complaint")
        self.assertFalse(may_send(self.db, "ada@example.test"))

    def test_invalid_schema_and_body_limit(self) -> None:
        for raw, reason in ((b'[]', "invalid event"), (b'x' * 4097, "body too large")):
            with self.assertRaisesRegex(ValueError, reason):
                receive(self.db, raw, self.now, signature(raw, self.now, self.secret),
                        self.secret, self.now)
        self.assertEqual(self.count(), 0)

    def test_invalid_json_has_no_effect(self) -> None:
        for raw in (b"not json", b"\xff"):
            with self.subTest(raw=raw):
                self.assertEqual(
                    handle(self.db, raw, self.now,
                           signature(raw, self.now, self.secret), self.secret, self.now),
                    422,
                )
                self.assertEqual(self.count(), 0)
                self.assertEqual(
                    self.db.execute("SELECT COUNT(*) FROM suppressed").fetchone()[0], 0,
                )
                self.assertEqual(
                    self.db.execute("SELECT COUNT(*) FROM quarantine").fetchone()[0], 0,
                )
                self.assertEqual(
                    self.db.execute("SELECT * FROM sent").fetchall(),
                    [("m-7", "ada@example.test")],
                )

    def test_status_mapping(self) -> None:
        def status(raw: bytes, ts: int | None = None, sig: str | None = None) -> int:
            ts = self.now if ts is None else ts
            sig = signature(raw, ts, self.secret) if sig is None else sig
            return handle(self.db, raw, ts, sig, self.secret, self.now)

        good = fixture("e1", "delivered")
        self.assertEqual(status(good), 200)
        self.assertEqual(status(good), 200)  # duplicate is acknowledged
        self.assertEqual(status(good, sig="0" * 64), 401)
        self.assertEqual(status(good, ts=self.now - 301), 401)
        self.assertEqual(status(b"[]"), 422)
        self.assertEqual(status(b"x" * 4097), 413)
        self.assertEqual(status(fixture("e1", "complaint")), 409)
        stranger = json.loads(good)
        stranger.update(event_id="e9", recipient="other@example.test")
        self.assertEqual(status(json.dumps(stranger).encode()), 200)
        self.db.execute("""
            CREATE TRIGGER fail_events BEFORE INSERT ON events
            BEGIN SELECT RAISE(ABORT, 'simulated storage failure'); END;
        """)
        self.assertEqual(status(fixture("e5", "delivered")), 500)


if __name__ == "__main__":
    unittest.main()
