"""Shared definitions imported by the producer and the consumer."""

import os

from huey import SqliteHuey  # type: ignore[import-untyped]

huey = SqliteHuey("exports", filename=os.environ["LESSON_QUEUE_DB"])


@huey.task()  # type: ignore[untyped-decorator]
def export_name(report_id: int) -> str:
    return f"report-{report_id}.csv"
