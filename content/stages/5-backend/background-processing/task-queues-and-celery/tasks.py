"""Celery application for the local, disposable Redis lab."""

import os

from celery import Celery

from report_logic import summarize

app = Celery(
    "report_lab",
    broker=os.environ.get("BROKER_URL", "redis://127.0.0.1:6395/0"),
    backend=os.environ.get("RESULT_BACKEND", "redis://127.0.0.1:6395/1"),
)
app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    result_accept_content=["json"],
    result_expires=300,
    task_default_queue="report_lab",
)


@app.task(name="report_lab.build_report")
def build_report(report_id: str, amounts: list[int]) -> dict[str, str | int]:
    return summarize(report_id, amounts)
