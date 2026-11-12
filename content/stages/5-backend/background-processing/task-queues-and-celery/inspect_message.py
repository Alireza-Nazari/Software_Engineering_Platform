"""Inspect a Celery protocol-v2 message locally without publishing it."""

from tasks import app, build_report

message = app.amqp.create_task_message(
    "teaching-id", build_report.name, args=("r-42", [1200, 800, 500])
)
print("task:", message.headers["task"])
print("id:", message.headers["id"])
print("args:", message.body[0])
print("kwargs:", message.body[1])
