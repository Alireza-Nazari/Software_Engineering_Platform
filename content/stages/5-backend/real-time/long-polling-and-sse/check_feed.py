"""Exercise real loopback HTTP requests; run with python3 -B check_feed.py."""
from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPConnection
import json
from threading import Thread
from feed_lab import Feed, frame, make_server


def main() -> None:
    feed = Feed()
    server = make_server(0, feed)
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    port = server.server_port

    def request(method: str, path: str, headers: dict[str, str] | None = None) -> tuple[int, bytes]:
        connection = HTTPConnection("127.0.0.1", port, timeout=5)
        try:
            connection.request(method, path, headers=headers or {})
            response = connection.getresponse()
            return response.status, response.read()
        finally:
            connection.close()

    try:
        code, body = request("GET", "/poll?after=2")
        assert code == 200 and json.loads(body) == [[3, "shipped"]]
        print("poll replay: [[3, 'shipped']]")
        code, body = request("GET", "/poll?after=3")
        assert code == 200 and json.loads(body) == []
        print("poll timeout: []")
        with ThreadPoolExecutor(max_workers=1) as pool:
            pending = pool.submit(request, "GET", "/poll?after=3")
            assert request("POST", "/publish") == (200, b"4\n")
            code, body = pending.result(timeout=5)
            assert code == 200 and json.loads(body) == [[4, "delivered"]]
        print("poll after publication: [[4, 'delivered']]")
        connection = HTTPConnection("127.0.0.1", port, timeout=5)
        try:
            connection.request("GET", "/events?after=0", headers={"Last-Event-ID": "2"})
            response = connection.getresponse()
            assert response.status == 200
            assert response.getheader("Content-Type") == "text/event-stream"
            first = response.readline()
            assert first == b"retry: 1000\n"  # Read incrementally, before the body ends.
            body = first + response.read()
            assert frame(3, "shipped") in body and frame(4, "delivered") in body
            assert b"id: 1\n" not in body and b"id: 2\n" not in body
            assert b": heartbeat\n\n" in body
        finally:
            connection.close()
        print("SSE replay after 2: [3, 4]")
        for path in ("/poll?after=-1", "/events?after=999", "/poll?after=oops"):
            assert request("GET", path)[0] == 400
        assert request("GET", "/events", {"Last-Event-ID": "bad"})[0] == 400
        print("invalid cursors: rejected")
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


if __name__ == "__main__":
    main()
