"""One bounded TCP exchange on loopback; Python 3.13, no dependencies."""

import argparse
import socket


def receive_to_eof(sock: socket.socket, limit: int = 1024) -> bytes:
    data = bytearray()
    while True:
        chunk = sock.recv(256)
        if chunk == b"":
            return bytes(data)
        data.extend(chunk)
        if len(data) > limit:
            raise ValueError("message exceeds the demo limit")


def exchange(omit_half_close: bool = False) -> None:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
        listener.bind(("127.0.0.1", 0))
        listener.listen(1)
        listener.settimeout(2.0)
        address = listener.getsockname()
        with socket.create_connection(address, timeout=2.0) as client:
            connection, _ = listener.accept()
            with connection as server:
                server.settimeout(2.0)
                client.sendall(b"report\n")
                if not omit_half_close:
                    client.shutdown(socket.SHUT_WR)
                try:
                    request = receive_to_eof(server)
                except TimeoutError:
                    if not omit_half_close:
                        raise
                    print("server: timed out waiting for request EOF")
                    print("cause: client has not closed its sending direction")
                    return
                print("server received:", repr(request))
                server.sendall(b"saved\n")
                server.shutdown(socket.SHUT_WR)
                response = receive_to_eof(client)
                print("client received:", repr(response))
                print("both receive loops reached EOF")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--omit-half-close", action="store_true")
    exchange(parser.parse_args().omit_half_close)
