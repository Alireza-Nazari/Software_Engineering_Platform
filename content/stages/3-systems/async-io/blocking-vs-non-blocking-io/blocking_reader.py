import socket
import threading


def main() -> None:
    reader, writer = socket.socketpair()
    entering = threading.Event()
    finished = threading.Event()
    result: list[bytes] = []

    def receive() -> None:
        entering.set()
        result.append(reader.recv(1))
        finished.set()

    with reader, writer:
        worker = threading.Thread(target=receive, daemon=True)
        worker.start()
        if not entering.wait(timeout=5):
            raise RuntimeError("Reader thread did not start")
        print("before send: result available =", finished.is_set())
        print("main thread can still work")
        writer.sendall(b"K")
        worker.join(timeout=5)
        if worker.is_alive():
            raise RuntimeError("Reader thread did not finish")
        print("received:", result[0])


if __name__ == "__main__":
    main()
