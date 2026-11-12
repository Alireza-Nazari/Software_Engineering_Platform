from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

import requests
import vcr  # type: ignore[import-untyped]


class Handler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        body = b'{"cents": 700}'
        self.send_response_only(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format: str, *args: object) -> None:
        pass


def main() -> None:
    server = HTTPServer(("127.0.0.1", 0), Handler)
    worker = Thread(target=server.serve_forever, daemon=True)
    worker.start()
    url = f"http://127.0.0.1:{server.server_port}/quote"
    running = True

    def stop() -> None:
        nonlocal running
        if running:  # Safe to call from both the replay step and `finally`.
            server.shutdown()
            worker.join()
            server.server_close()
            running = False

    recorder = vcr.VCR(
        filter_headers=["authorization"],
        filter_query_parameters=["api_key"],
        match_on=["method", "scheme", "host", "port", "path", "query"],
    )
    try:
        with TemporaryDirectory(dir=Path(__file__).parent) as folder:
            cassette_path = str(Path(folder) / "quote.yaml")
            with requests.Session() as session:
                session.trust_env = False
                with recorder.use_cassette(cassette_path, record_mode="once"):
                    response = session.get(
                        url,
                        params={"country": "US", "api_key": "demo-query-secret"},
                        headers={"Authorization": "Bearer demo-header-secret"},
                        timeout=2.0,
                    )
                    response.raise_for_status()
                    assert response.json() == {"cents": 700}
                    print("recorded:", response.json()["cents"])

                stop()  # Replay below must be answered by the cassette alone.
                saved = Path(cassette_path).read_text()
                assert "demo-query-secret" not in saved
                assert "demo-header-secret" not in saved

                with recorder.use_cassette(cassette_path, record_mode="none") as tape:
                    replay = session.get(url, params={"country": "US"}, timeout=2.0)
                    replay.raise_for_status()
                    assert replay.json() == {"cents": 700}
                    assert tape.play_count == 1
                    print("replayed with server stopped:", replay.json()["cents"])
                print("saved secrets:", False)
    finally:
        stop()


if __name__ == "__main__":
    main()
