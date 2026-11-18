"""Small, deterministic tasks for the Celery 5.7 workflow laboratory."""

from celery import Celery

app = Celery(
    "workflows",
    broker="redis://127.0.0.1:6397/0",
    backend="redis://127.0.0.1:6397/1",
)
app.conf.update(
    task_default_queue="workflow-lab",
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    task_ignore_result=False,
)


@app.task
def subtotal(rows: list[int]) -> int:
    return sum(rows)


@app.task
def add_fee(amount: int, fee: int) -> int:
    return amount + fee


@app.task
def make_report(totals: list[int], label: str) -> str:
    return f"{label}: {sum(totals)}"


@app.task
def label_only(label: str) -> str:
    return label


@app.task
def fail_partition(partition: str) -> int:
    raise ValueError(f"invalid partition: {partition}")
