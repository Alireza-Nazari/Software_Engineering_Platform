from celery import Celery

app = Celery("automatic", broker="memory://")


@app.task(
    autoretry_for=(TimeoutError,),
    retry_backoff=2,
    retry_backoff_max=30,
    retry_jitter=True,
    max_retries=3,
)
def fetch_status(order_id: int) -> str:
    if order_id <= 0:
        raise ValueError("order_id must be positive")
    raise TimeoutError("service unavailable")


if __name__ == "__main__":
    result = fetch_status.apply(args=(42,))
    print(result.state, type(result.result).__name__)
