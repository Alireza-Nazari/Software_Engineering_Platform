"""Run with --local to inspect events; no flag uses SENTRY_DSN if configured."""

import argparse
import logging
import os

import sentry_sdk
from sentry_sdk.integrations.logging import LoggingIntegration

from filter_capture import before_send
from local_capture import MemoryTransport


def handle_request(quantity: int, request_id: str) -> int:
    with sentry_sdk.isolation_scope() as scope:
        scope.set_tag("feature", "checkout")
        scope.set_context("request_link", {"id": request_id})
        if quantity < 1:
            return 400
        try:
            raise RuntimeError("synthetic inventory outage")
        except RuntimeError as error:
            sentry_sdk.capture_exception(error)
            return 503


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--local", action="store_true")
    args = parser.parse_args()
    recorder = MemoryTransport() if args.local else None
    sentry_sdk.init(
        dsn="https://public@example.invalid/1" if args.local else os.getenv("SENTRY_DSN", ""),
        transport=recorder,
        environment="lesson" if args.local else os.getenv("SENTRY_ENVIRONMENT", "development"),
        release="checkout@1.0.0" if args.local else os.getenv("SENTRY_RELEASE", "checkout@dev"),
        send_default_pii=False,
        include_local_variables=False,
        include_source_context=False,
        max_request_body_size="never",
        before_send=before_send,
        sample_rate=1.0,
        traces_sample_rate=0.0,
        auto_enabling_integrations=False,
        integrations=[LoggingIntegration(level=logging.INFO, event_level=None, capture_sentry_logs=False)],
    )
    print("invalid input:", handle_request(0, "demo-invalid"))
    print("dependency failed:", handle_request(1, "demo-failed"))
    sentry_sdk.flush(timeout=2.0)
    if recorder is not None:
        print("local events:", len(recorder.events))
        print("release:", recorder.events[0]["release"])


if __name__ == "__main__":
    main()
