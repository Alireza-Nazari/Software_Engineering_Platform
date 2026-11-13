"""Celery 5.7 lesson app; memory broker by default, Redis in live_demo.py."""
import os

from celery import Celery, Task
from kombu import Queue

app = Celery(
    "routing_lesson",
    broker=os.environ.get("LESSON_BROKER", "memory://"),
    backend=os.environ.get("LESSON_BACKEND", "cache+memory://"),
)
app.conf.update(
    task_default_queue="default",
    task_queues=(Queue("default"), Queue("urgent"), Queue("bulk")),
    task_create_missing_queues=False,
    task_routes={
        "lesson.receipt": {"queue": "urgent"},
        "lesson.report": {"queue": "bulk"},
    },
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
)


def receipt_text(order_id: int, retries: int) -> str:
    if order_id <= 0:
        raise ValueError("order_id must be positive")
    # A deterministic stand-in for a temporarily unavailable dependency.
    if retries < 2:
        raise TimeoutError("receipt service unavailable")
    return f"receipt:{order_id}"


@app.task(bind=True, name="lesson.receipt", max_retries=3)
def receipt(self: Task, order_id: int) -> str:
    try:
        return receipt_text(order_id, self.request.retries)
    except TimeoutError as exc:
        delay = min(2 * 2 ** self.request.retries, 30)
        raise self.retry(exc=exc, countdown=delay)


@app.task(name="lesson.report")
def report(rows: int) -> str:
    if rows < 0:
        raise ValueError("rows must be nonnegative")
    return f"report:{rows}"
