"""Exercise a real beat tick and worker through an in-process memory broker."""

from datetime import UTC, datetime
from threading import Event

from celery import Celery
from celery.beat import Scheduler
from celery.contrib.testing.worker import start_worker
from celery.schedules import crontab


def main() -> None:
    app = Celery("scheduled_jobs_demo", broker="memory://", backend="cache+memory://")
    app.conf.timezone = "UTC"

    def fixed_now() -> datetime:
        return datetime(2026, 11, 12, 2, 0, tzinfo=UTC)

    app.now = fixed_now
    finished = Event()
    completed: list[str] = []

    @app.task(name="reports.refresh")
    def refresh(label: str) -> None:
        completed.append(label)
        finished.set()

    app.conf.beat_schedule = {
        "daily-report": {
            "task": "reports.refresh",
            "schedule": crontab(hour=2, minute=0, app=app),
            "args": ("daily",),
        },
    }
    scheduler = Scheduler(app=app, lazy=True)
    scheduler.update_from_dict(app.conf.beat_schedule)
    scheduler.schedule["daily-report"].last_run_at = datetime(2026, 11, 11, 2, tzinfo=UTC)

    print("before tick:", completed)
    with start_worker(app, pool="solo", concurrency=1, perform_ping_check=False, loglevel="ERROR"):
        scheduler.tick()
        if not finished.wait(timeout=5):
            raise RuntimeError("The demonstration task did not finish")
        print("dispatch count:", scheduler.schedule["daily-report"].total_run_count)
        print("completed:", completed)
    scheduler.close()


if __name__ == "__main__":
    main()
