"""Preview a calendar trigger, then execute one bounded APScheduler job."""

from datetime import UTC, datetime
from threading import Event

from apscheduler.events import EVENT_JOB_SUBMITTED, JobSubmissionEvent
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger


def main() -> None:
    trigger = CronTrigger(hour=2, minute=0, timezone="UTC")
    next_run = trigger.get_next_fire_time(None, datetime(2026, 11, 12, 1, 59, tzinfo=UTC))
    assert next_run is not None
    print("next:", next_run.isoformat())

    submitted = Event()

    def refresh() -> None:
        print("report refreshed")

    def on_submit(event: JobSubmissionEvent) -> None:
        submitted.set()

    scheduler = BackgroundScheduler(timezone="UTC")
    scheduler.add_listener(on_submit, EVENT_JOB_SUBMITTED)
    scheduler.add_job(
        refresh,
        "date",
        run_date=datetime.now(UTC),
        id="report-demo",
        replace_existing=True,
        misfire_grace_time=30,
        coalesce=True,
        max_instances=1,
    )
    scheduler.start()
    try:
        if not submitted.wait(timeout=5):
            raise RuntimeError("The demonstration job was not submitted")
    finally:
        scheduler.shutdown(wait=True)
    print("scheduler stopped")


if __name__ == "__main__":
    main()
