"""Real HTTP front door for receiver_lab.py: standard library only, localhost only.

  python3 http_receiver.py serve          # listens on 127.0.0.1:8943
  python3 http_receiver.py sign '<body>'  # prints a timestamp and signature for curl
"""

import sys
import time
from http.server import BaseHTTPRequestHandler, HTTPServer

import receiver_lab as lab

DB = lab.open_db(":memory:")  # one connection; fine for a single-threaded demo


class Handler(BaseHTTPRequestHandler):
    def do_POST(self) -> None:
        if self.path != "/webhooks":
            return self.reply(404, "not found")
        header = self.headers.get("Content-Length")
        if header is None:
            return self.reply(411, "length required")
        if not header.isascii() or not header.isdigit():  # rejects "-5" and "abc"
            return self.reply(400, "bad Content-Length")
        length = int(header)
        if length > lab.MAX_BODY:  # refuse before reading the body
            return self.reply(413, "too large")
        raw = self.rfile.read(length)  # the original bytes, before any JSON parsing
        status, message = lab.receive(
            DB, raw,
            self.headers.get("X-Demo-Timestamp", ""),
            self.headers.get("X-Demo-Signature", ""),
            int(time.time()),
        )
        self.reply(status, message)

    def reply(self, status: int, message: str) -> None:
        body = (message + "\n").encode()
        self.send_response(status)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    if sys.argv[1:2] == ["serve"]:
        HTTPServer(("127.0.0.1", 8943), Handler).serve_forever()
    elif sys.argv[1:2] == ["sign"] and len(sys.argv) == 3:
        stamp = str(int(time.time()))
        print(stamp, lab.sign(sys.argv[2].encode(), stamp))
    else:
        sys.exit(__doc__)
