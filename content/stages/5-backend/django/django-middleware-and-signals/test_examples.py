"""Regression checks: run .venv/bin/python test_examples.py after installing Django."""

import contextlib
import io
import unittest

import django
from django.conf import settings

settings.configure(
    SECRET_KEY="test-only",
    INSTALLED_APPS=["notice_app.apps.NoticeConfig"],
    ROOT_URLCONF="middleware_demo",
    ALLOWED_HOSTS=["testserver"],
    MIDDLEWARE=[
        "middleware_demo.trace",
        "middleware_demo.maintenance",
        "middleware_demo.stamp",
    ],
    DATABASES={
        name: {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}
        for name in ["default", "archive"]
    },
)
django.setup()
from django.apps import apps
from django.db import connections, transaction
from django.dispatch import Signal
from django.test import Client, override_settings

from notice_app.models import Note
from notice_app.signals import delivered

for alias in ["default", "archive"]:
    with connections[alias].schema_editor() as editor:
        editor.create_model(Note)


class Boundaries(unittest.TestCase):
    def setUp(self):
        for alias in ["default", "archive"]:
            Note.objects.using(alias).all().delete()
        delivered.clear()

    def test_middleware_early_and_normal(self):
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            client = Client()
            ordinary = client.get("/open/")
            early = client.get("/closed/")
        self.assertEqual(ordinary.status_code, 200)
        self.assertEqual(ordinary["X-Lesson"], "middleware")
        self.assertEqual(early.status_code, 503)
        self.assertNotIn("X-Lesson", early)
        self.assertEqual(output.getvalue().count("view"), 1)
        self.assertEqual(output.getvalue().count("outer: after"), 2)

    def test_moving_header_layer_covers_early_response(self):
        with override_settings(
            MIDDLEWARE=[
                "middleware_demo.trace",
                "middleware_demo.stamp",
                "middleware_demo.maintenance",
            ]
        ), contextlib.redirect_stdout(io.StringIO()):
            response = Client().get("/closed/")
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response["X-Lesson"], "middleware")

    def test_commit_waits_and_autocommit_is_immediate(self):
        with transaction.atomic():
            Note.objects.create(text="first")
            self.assertEqual(delivered, [])
        self.assertEqual(delivered, ["first"])
        Note.objects.create(text="second")
        self.assertEqual(delivered, ["first", "second"])

    def test_rollback_discards_row_and_callback(self):
        with self.assertRaises(ValueError), transaction.atomic():
            Note.objects.create(text="gone")
            raise ValueError("abort")
        self.assertEqual(delivered, [])
        self.assertEqual(Note.objects.count(), 0)

    def test_updates_raw_and_bulk_do_not_notify(self):
        note = Note.objects.create(text="initial")
        delivered.clear()
        note.text = "edited"
        note.save()
        Note(text="fixture").save_base(raw=True)
        Note.objects.bulk_create([Note(text="bulk")])
        Note.objects.filter(pk=note.pk).update(text="direct")
        note.text = "bulk updated"
        Note.objects.bulk_update([note], ["text"])
        self.assertEqual(delivered, [])
        self.assertEqual(Note.objects.count(), 3)
        note.refresh_from_db()
        self.assertEqual(note.text, "bulk updated")

    def test_saving_connection_is_respected(self):
        with transaction.atomic(using="archive"):
            Note.objects.using("archive").create(text="other database")
            self.assertEqual(delivered, [])
        self.assertEqual(delivered, ["other database"])
        self.assertEqual(Note.objects.count(), 0)
        self.assertEqual(Note.objects.using("archive").count(), 1)

    def test_repeated_ready_does_not_duplicate(self):
        config = apps.get_app_config("notice_app")
        config.ready()
        config.ready()
        Note.objects.create(text="once")
        self.assertEqual(delivered, ["once"])

    def test_callback_exception_cannot_undo_commit(self):
        def fail():
            raise ValueError("external service failed")

        with self.assertRaises(ValueError), transaction.atomic():
            Note.objects.create(text="persisted")
            transaction.on_commit(fail)
        self.assertTrue(Note.objects.filter(text="persisted").exists())

    def test_inner_rollback_only_discards_inner_callback(self):
        with transaction.atomic():
            Note.objects.create(text="outer")
            try:
                with transaction.atomic():
                    Note.objects.create(text="inner")
                    raise ValueError("rollback savepoint")
            except ValueError:
                pass
            self.assertEqual(delivered, [])
        self.assertEqual(delivered, ["outer"])

    def test_send_exception_and_robust_difference(self):
        signal = Signal()
        calls = []

        def fail(sender, **kwargs):
            raise ValueError("receiver failed")

        def record(sender, **kwargs):
            calls.append("later")

        signal.connect(fail)
        signal.connect(record)
        with self.assertRaises(ValueError):
            signal.send(sender=Boundaries)
        self.assertEqual(calls, [])
        with self.assertLogs("django.dispatch", level="ERROR"):
            results = signal.send_robust(sender=Boundaries)
        self.assertEqual(calls, ["later"])
        self.assertIsInstance(results[0][1], ValueError)

    def test_class_middleware_sets_header_and_keeps_no_request_state(self):
        with override_settings(
            MIDDLEWARE=["class_middleware_demo.TimingMiddleware"]
        ):
            response = Client().get("/open/")
        self.assertIn("X-Elapsed-Ms", response)
        from class_middleware_demo import TimingMiddleware

        self.assertEqual(set(vars(TimingMiddleware(lambda r: r))), {"get_response"})

    def test_view_exception_becomes_500_before_outer_middleware_sees_it(self):
        output = io.StringIO()
        with override_settings(
            MIDDLEWARE=["exception_demo.watcher"],
            ROOT_URLCONF="exception_demo",
        ), contextlib.redirect_stdout(output), self.assertLogs(
            "django.request", level="ERROR"
        ):
            response = Client(raise_request_exception=False).get("/broken/")
        self.assertEqual(response.status_code, 500)
        self.assertIn("got a response with status 500", output.getvalue())
        self.assertNotIn("caught", output.getvalue())

    def test_two_module_names_need_dispatch_uid(self):
        import subprocess
        import sys
        from pathlib import Path

        out = subprocess.run(
            [sys.executable, "two_names_demo.py"],
            cwd=Path(__file__).parent,
            capture_output=True,
            text=True,
            check=True,
        ).stdout
        self.assertIn("same function object: False", out)
        self.assertIn("uid: None | receiver calls for one send: 2", out)
        self.assertIn("uid: demo.on_ping | receiver calls for one send: 1", out)


if __name__ == "__main__":
    unittest.main(verbosity=2)
