"""Local HTTP laboratory; dependency observations and elapsed time are simulated."""

from collections.abc import Callable
from dataclasses import dataclass
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
from threading import Lock, Thread
from time import monotonic
from urllib.parse import urlsplit


@dataclass(frozen=True)
class Sample:
    ok: bool
    checked_at: float


class HealthState:
    def __init__(self, clock: Callable[[], float] = monotonic) -> None:
        self._clock = clock
        self._lock = Lock()
        self._initialized = False
        self._withdrawing = False
        self._sample: Sample | None = None

    def initialize(self) -> None:
        with self._lock:
            self._initialized = True

    def publish(self, ok: bool) -> None:
        # Call only after a dependency check completes, including a failed check.
        with self._lock:
            self._sample = Sample(ok, self._clock())

    def begin_withdrawal(self) -> None:
        with self._lock:
            self._withdrawing = True

    def response(self, path: str) -> tuple[int, str]:
        if path == "/livez":
            return 200, "ok"  # Shallow evidence: the HTTP handler ran.
        if path not in {"/readyz", "/health"}:
            return 404, "not_found"
        with self._lock:
            sample = self._sample
            ready = (
                self._initialized
                and not self._withdrawing
                and sample is not None
                and sample.ok
                and 0.0 <= self._clock() - sample.checked_at < 5.0
            )
        return (200, "ok") if ready else (503, "unavailable")


def make_handler(state: HealthState) -> type[BaseHTTPRequestHandler]:
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            status, message = state.response(urlsplit(self.path).path)
            body = json.dumps({"status": message}).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, format: str, *args: object) -> None:
            # Omit timestamps and addresses to keep the teaching output stable.
            pass

    return Handler


def fetch(port: int, path: str) -> tuple[int, str]:
    connection = HTTPConnection("127.0.0.1", port, timeout=2.0)
    try:
        connection.request("GET", path)
        response = connection.getresponse()
        body = response.read().decode("utf-8")
        assert response.getheader("Content-Type") == "application/json"
        assert response.getheader("Cache-Control") == "no-store"
        return response.status, body
    finally:
        connection.close()


@dataclass
class ManualClock:
    value: float = 100.0

    def __call__(self) -> float:
        return self.value


def main() -> None:
    clock = ManualClock()
    state = HealthState(clock)
    server = HTTPServer(("127.0.0.1", 0), make_handler(state))
    thread = Thread(target=server.serve_forever, kwargs={"poll_interval": 0.05})
    thread.start()

    def observe(label: str, expected_ready: int) -> None:
        live = fetch(server.server_port, "/livez")
        ready = fetch(server.server_port, "/readyz")
        health = fetch(server.server_port, "/health")
        expected_body = '{"status": "ok"}' if expected_ready == 200 else '{"status": "unavailable"}'
        assert live == (200, '{"status": "ok"}')
        assert ready == (expected_ready, expected_body)
        assert health == ready
        # A query string such as ?verbose must not change which route matches.
        assert fetch(server.server_port, "/readyz?verbose") == ready
        print(f"{label}: live={live[0]} ready={ready[0]} health={health[0]}")

    try:
        observe("startup", 503)
        state.initialize()
        observe("no observation", 503)
        state.publish(True)
        observe("ready", 200)
        state.publish(False)
        observe("database down", 503)
        state.publish(True)
        clock.value += 5.0  # Exactly the maximum age: no sleeping required.
        observe("stale", 503)
        state.publish(True)
        observe("recovered", 200)
        state.begin_withdrawal()
        state.publish(True)
        observe("withdrawing", 503)
        missing = fetch(server.server_port, "/typo")
        assert missing == (404, '{"status": "not_found"}')
        print(f"unknown path: {missing[0]}")
    finally:
        server.shutdown()
        thread.join()
        server.server_close()


if __name__ == "__main__":
    main()
