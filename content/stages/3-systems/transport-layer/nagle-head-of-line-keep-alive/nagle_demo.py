"""Real loopback demonstration: split command with and without TCP_NODELAY."""

import socket
import statistics
import threading
import time

ROUNDS = 200


def serve(listener: socket.socket) -> None:
    conn, _ = listener.accept()
    with conn:
        buf = b""
        while True:
            chunk = conn.recv(1024)
            if not chunk:
                return
            buf += chunk
            while b"\n" in buf:
                _, buf = buf.split(b"\n", 1)
                conn.sendall(b"OK\n")


def run(nodelay: bool) -> list[float]:
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        listener.listen(1)
        threading.Thread(target=serve, args=(listener,), daemon=True).start()
        with socket.create_connection(listener.getsockname()) as client:
            client.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, int(nodelay))
            times = []
            for _ in range(ROUNDS):
                start = time.perf_counter()
                client.sendall(b"GO ")
                client.sendall(b"NOW\n")
                reply = b""
                while not reply.endswith(b"\n"):
                    reply += client.recv(16)
                times.append((time.perf_counter() - start) * 1000)
            return times


def main() -> None:
    for nodelay in (False, True):
        times = run(nodelay)
        print(f"TCP_NODELAY={int(nodelay)}: median {statistics.median(times):.2f} ms, "
              f"max {max(times):.2f} ms over {ROUNDS} round trips")


if __name__ == "__main__":
    main()
