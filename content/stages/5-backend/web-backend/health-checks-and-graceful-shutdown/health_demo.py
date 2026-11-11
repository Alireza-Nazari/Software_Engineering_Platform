"""Local CPython 3.13 lab; run directly, not inside the browser runtime.

  python3 health_demo.py          scripted demo: sends itself SIGTERM
  python3 health_demo.py serve [PORT]   real server (default 8765): stop it with `kill -TERM <pid>`
"""

from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import signal
import sys
import time
from threading import Event, Lock, Thread
from types import FrameType

WITHDRAW_SECONDS = 3.0  # serve mode: how long to keep admitting after readiness fails


class State:
    def __init__(self) -> None:
        self.lock = Lock()
        self.unready = False  # readiness: tells the router to stop sending
        self.closed = False  # admission: the app itself refuses new work
        self.active = 0
        self.entered = Event()
        self.release = Event()

    def ready(self) -> bool:
        with self.lock:
            return not self.unready

    def admit(self) -> bool:
        with self.lock:
            if self.closed:
                return False
            self.active += 1
            return True

    def begin_withdrawal(self) -> None:
        with self.lock:
            self.unready = True  # still admitting: late arrivals are served

    def close_admission(self) -> None:
        with self.lock:
            self.unready = True
            self.closed = True


def make_server(state: State, port: int) -> ThreadingHTTPServer:
    class Handler(BaseHTTPRequestHandler):
        def setup(self) -> None:
            super().setup()
            self.connection.settimeout(10.0)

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
            elif self.path in ("/work", "/quick", "/slow"):
                if not state.admit():
                    self.reply(503)
                    return
                try:
                    state.entered.set()
                    if self.path == "/work":  # held open until the demo releases it
                        self.reply(200 if state.release.wait(5.0) else 503)
                    elif self.path == "/slow":  # a request that takes 6 seconds
                        time.sleep(6)
                        self.reply(200)
                    else:  # /quick finishes at once
                        self.reply(200)
                finally:
                    with state.lock:
                        state.active -= 1
            else:
                self.reply(404)

    class Server(ThreadingHTTPServer):
        daemon_threads = False

    return Server(("127.0.0.1", port), Handler)


def demo() -> None:
    state = State()
    stop_requested = False

    def on_term(signum: int, frame: FrameType | None) -> None:
        nonlocal stop_requested
        # Do not acquire locks or wait inside a signal handler.
        stop_requested = True

    server = make_server(state, 0)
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
            # The script signals itself; a real supervisor would do this from outside.
            signal.raise_signal(signal.SIGTERM)
            if not stop_requested:
                raise AssertionError("SIGTERM handler did not run")
            state.begin_withdrawal()
            print("withdrawing: ready", get("/readyz"))
            print("withdrawing: late request", get("/quick"))
            state.close_admission()  # a real server would first wait out the routing delay
            print("closed: new request", get("/quick"))
            print("closed: live", get("/livez"))
            state.release.set()
            print("accepted work:", pending.result(timeout=10))
    finally:
        state.release.set()
        server.shutdown()  # serve_forever runs in the OTHER thread.
        server.server_close()  # Wait for the bounded request handlers.
        serving.join()
        signal.signal(signal.SIGTERM, previous)
    print("closed: active", state.active)


def serve(port: int = 8765) -> None:
    """A real process: another terminal sends SIGTERM with `kill -TERM <pid>`."""
    import os

    state = State()
    stop_requested = False

    def on_term(signum: int, frame: FrameType | None) -> None:
        nonlocal stop_requested
        stop_requested = True  # only set a flag; the main loop does the work

    signal.signal(signal.SIGTERM, on_term)
    server = make_server(state, port)
    Thread(target=server.serve_forever, kwargs={"poll_interval": 0.1}).start()
    print(f"pid {os.getpid()} listening on http://127.0.0.1:{port}", flush=True)
    while not stop_requested:  # the main thread polls the flag
        time.sleep(0.1)
    print("SIGTERM: readiness now 503, still admitting", flush=True)
    state.begin_withdrawal()
    time.sleep(WITHDRAW_SECONDS)  # routers need this long to notice
    print("admission closed, draining", flush=True)
    state.close_admission()
    server.shutdown()
    server.server_close()  # waits for request threads
    print("closed: active", state.active, flush=True)


if __name__ == "__main__":
    if sys.argv[1:2] == ["serve"]:
        serve(*map(int, sys.argv[2:3]))
    else:
        demo()
