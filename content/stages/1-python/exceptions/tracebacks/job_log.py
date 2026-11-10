import logging


def parse_quantity(text: str) -> int:
    return int(text)


def run_job(job_id: str, text: str) -> bool:
    try:
        quantity = parse_quantity(text)
    except ValueError:
        logging.exception("Quantity import failed: job=%s", job_id)  # noqa: LOG015
        return False
    print(f"Accepted {quantity} items")
    return True


logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
run_job("job-17", "many")
