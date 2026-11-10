"""Local CPython 3.13 lab; run directly, not inside the browser runtime."""

from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import signal
from threading import Event, Lock, Thread
from types import FrameType


class State:
    def __init__(self) -> None:
        self.lock = Lock()
        self.draining = False
        self.active = 0
        self.entered = Event()
        self.release = Event()

    def ready(self) -> bool:
        with self.lock:
            return not self.draining

    def admit(self) -> bool:
        with self.lock:
            if self.draining:
                return False
            self.active += 1
            return True

    def begin_drain(self) -> None:
        with self.lock:
            self.draining = True


def main() -> None:
    state = State()
    stop_requested = False

    def on_term(signum: int, frame: FrameType | None) -> None:
        nonlocal stop_requested
        # Do not acquire locks or wait inside a signal handler.
        stop_requested = True

    class Handler(BaseHTTPRequestHandler):
        def setup(self) -> None:
            super().setup()
            self.connection.settimeout(2.0)

        def log_message(self, format: str, *args: object) -> None:
            pass  # Keep this demonstration's output deterministic.

        def reply(self, status: int) -> None:
            body = f"{status}\n".encode("ascii")
            self.send_response(status)
            self.send_header("Content-Type", "text/plain")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self) -> None:
            if self.path == "/livez":
                self.reply(200)
            elif self.path == "/readyz":
                self.reply(200 if state.ready() else 503)
            elif self.path == "/work":
                if not state.admit():
                    self.reply(503)
                    return
                try:
                    state.entered.set()
                    # A bounded stand-in for an operation already in progress.
                    self.reply(200 if state.release.wait(5.0) else 503)
                finally:
                    with state.lock:
                        state.active -= 1
            else:
                self.reply(404)

    class Server(ThreadingHTTPServer):
        daemon_threads = False

    server = Server(("127.0.0.1", 0), Handler)
    serving = Thread(target=server.serve_forever, kwargs={"poll_interval": 0.02})

    def get(path: str) -> int:
        connection = HTTPConnection("127.0.0.1", server.server_port, timeout=10)
        try:
            connection.request("GET", path)
            response = connection.getresponse()
            response.read()
            return response.status
        finally:
            connection.close()

    previous = signal.signal(signal.SIGTERM, on_term)
    serving.start()
    try:
        with ThreadPoolExecutor(max_workers=1) as clients:
            print("before: ready", get("/readyz"))
            pending = clients.submit(get, "/work")
            if not state.entered.wait(5.0):
                raise TimeoutError("the first request did not enter")
            signal.raise_signal(signal.SIGTERM)
            if not stop_requested:
                raise AssertionError("SIGTERM handler did not run")
            state.begin_drain()
            print("draining: ready", get("/readyz"))
            print("draining: live", get("/livez"))
            print("new work:", get("/work"))
            state.release.set()
            print("accepted work:", pending.result(timeout=10))
    finally:
        state.release.set()
        server.shutdown()  # serve_forever runs in the OTHER thread.
        server.server_close()  # Wait for the bounded request handlers.
        serving.join()
        signal.signal(signal.SIGTERM, previous)
    print("closed: active", state.active)


if __name__ == "__main__":
    main()
