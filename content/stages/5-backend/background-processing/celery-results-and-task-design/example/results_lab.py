"""A real Celery worker thread, with a process-local broker and result backend."""

from celery import Celery
from celery.contrib.testing.worker import start_worker

app = Celery("results_lab", broker="memory://", backend="cache+memory://")
app.conf.update(task_serializer="json", result_serializer="json", accept_content=["json"])


@app.task
def add(left: int, right: int) -> int:
    return left + right


@app.task
def reject() -> None:
    raise ValueError("invalid report")


def main() -> None:
    unknown = app.AsyncResult("never-submitted")
    print("unknown:", unknown.state, unknown.ready())
    with start_worker(app, pool="solo", perform_ping_check=False, loglevel="CRITICAL"):
        result = add.delay(2, 3)
        value = result.get(timeout=10)
        print("completed:", result.state, result.ready(), result.successful(), value)
        failed = reject.delay()
        try:
            failed.get(timeout=10)
        except ValueError as error:
            print("caught:", str(error))
        print("failed:", failed.state, failed.ready(), failed.successful())
        result.forget()
        failed.forget()
        print("forgotten:", app.AsyncResult(result.id).state)


if __name__ == "__main__":
    main()
