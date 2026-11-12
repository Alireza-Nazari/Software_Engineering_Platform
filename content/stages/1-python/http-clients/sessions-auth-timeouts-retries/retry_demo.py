"""Inspect urllib3 retry decisions and backoff without sleeping or networking."""

from urllib3.response import HTTPResponse
from urllib3.util import Retry


def main() -> None:
    policy = Retry(
        total=2, status=2, connect=0, read=0, other=0, redirect=0,
        allowed_methods=frozenset({"GET"}),
        status_forcelist=(429, 502, 503, 504),
        backoff_factor=0.5,
        backoff_jitter=0.0,
        respect_retry_after_header=True,
        raise_on_status=False,
    )
    print("GET 503:", policy.is_retry("GET", 503))
    print("POST 503:", policy.is_retry("POST", 503))
    print("GET 401:", policy.is_retry("GET", 401))
    print("GET 413 with Retry-After:", policy.is_retry("GET", 413, has_retry_after=True))
    failed_response = HTTPResponse(status=503)
    for failure in (1, 2):
        policy = policy.increment(method="GET", url="/items", response=failed_response)
        print("after failure", failure, "backoff:", float(policy.get_backoff_time()))
    print("retries remaining:", policy.total)


if __name__ == "__main__":
    main()
