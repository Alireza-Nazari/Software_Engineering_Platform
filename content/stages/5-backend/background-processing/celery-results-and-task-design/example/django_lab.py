"""Verify commit hooks and repeated delivery using an actual worker thread."""

import os
import time
from pathlib import Path
from tempfile import TemporaryDirectory


def main() -> None:
    with TemporaryDirectory(prefix="report-lab-", dir=Path(__file__).parent) as directory:
        os.environ["LESSON_DB"] = str(Path(directory) / "reports.sqlite3")
        os.environ["LESSON_BROKER"] = "memory://"
        os.environ["LESSON_BACKEND"] = "cache+memory://"
        os.environ.setdefault("DJANGO_SETTINGS_MODULE", "demo_project.settings")
        import django

        django.setup()
        from celery.contrib.testing.worker import start_worker
        from demo_project.celery import app
        from django.db import connection, connections, transaction
        from reports.models import Report
        from reports.services import request_report
        from reports.tasks import build_report

        with connection.schema_editor() as editor:
            editor.create_model(Report)
        with start_worker(app, pool="solo", perform_ping_check=False, loglevel="CRITICAL"):
            with transaction.atomic():
                report_id = request_report([1200, 800])
                print("before commit:", Report.objects.get(pk=report_id).ready)

            deadline = time.monotonic() + 10
            while not Report.objects.get(pk=report_id).ready:
                if time.monotonic() >= deadline:
                    raise TimeoutError("worker did not finish the report")
                time.sleep(0.05)
            report = Report.objects.get(pk=report_id)
            print("after commit:", report.ready, report.total_cents)

            # Simulate a stale snapshot: the stored amounts now sum to 1, so an
            # unguarded rewrite would visibly change the total.
            Report.objects.filter(pk=report_id).update(amounts=[1])
            duplicate = build_report.delay(report_id)
            assert duplicate.get(timeout=10) == report_id
            duplicate.forget()
            report.refresh_from_db()
            print("after guarded duplicate:", Report.objects.count(), report.total_cents)

            # The same write without the ready=False guard changes the stored total.
            Report.objects.filter(pk=report_id).update(total_cents=sum(report.amounts), ready=True)
            report.refresh_from_db()
            print("after unguarded duplicate:", report.total_cents)

            try:
                with transaction.atomic():
                    request_report([999])
                    raise ValueError("cancel request")
            except ValueError:
                pass
            print("after rollback:", Report.objects.count())
        connections.close_all()


if __name__ == "__main__":
    main()
