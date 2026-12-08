"""A finite, sequential TCP command server for a local laboratory."""

import argparse
import socket

from framing import recv_frame, send_frame


def serve(port: int, clients: int) -> None:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
        listener.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        listener.bind(("127.0.0.1", port))
        listener.listen(5)
        listener.settimeout(30)
        actual_port = listener.getsockname()[1]
        print(f"ready on 127.0.0.1:{actual_port}", flush=True)
        for _ in range(clients):
            conn, peer = listener.accept()
            with conn:
                conn.settimeout(5)
                count = 0
                try:
                    while True:
                        payload = recv_frame(conn)
                        if payload is None:
                            break
                        command = payload.decode("utf-8")
                        if command == "PING":
                            reply = "PONG"
                        elif command.startswith("ECHO "):
                            reply = command[5:]
                        else:
                            reply = "ERR unknown command"
                        send_frame(conn, reply.encode("utf-8"))
                        count += 1
                    print(f"handled {count} requests", flush=True)
                except (OSError, EOFError, ValueError) as error:
                    print(f"connection rejected: {type(error).__name__}", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=65432)
    parser.add_argument("--clients", type=int, default=1)
    args = parser.parse_args()
    if not 0 <= args.port <= 65535 or args.clients < 1:
        parser.error("port must be 0..65535 and clients must be positive")
    serve(args.port, args.clients)
