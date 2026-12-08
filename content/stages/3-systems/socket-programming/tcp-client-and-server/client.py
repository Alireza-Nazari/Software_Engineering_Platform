"""Two framed requests share one TCP connection."""

import argparse
import socket

from framing import recv_frame, send_frame


def run(port: int) -> None:
    with socket.create_connection(("127.0.0.1", port), timeout=5) as conn:
        for command in ("PING", "ECHO café"):
            send_frame(conn, command.encode("utf-8"))
            reply = recv_frame(conn)
            if reply is None:
                raise EOFError("server closed before replying")
            print(reply.decode("utf-8"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=65432)
    args = parser.parse_args()
    if not 1 <= args.port <= 65535:
        parser.error("port must be 1..65535")
    run(args.port)
