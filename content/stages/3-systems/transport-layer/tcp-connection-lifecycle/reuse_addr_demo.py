"""Rebind after a server-first close on macOS or Linux; Python 3.13."""

import argparse
import errno
import socket


def demonstrate(reuse: bool = False) -> None:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
        if reuse:
            listener.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        # A fresh port makes consecutive runs independent of earlier TIME_WAITs.
        listener.bind(("127.0.0.1", 0))
        address = listener.getsockname()
        listener.listen(1)
        listener.settimeout(2.0)
        with socket.create_connection(address, timeout=2.0) as client:
            connection, _ = listener.accept()
            with connection as server:
                server.settimeout(2.0)
                server.shutdown(socket.SHUT_WR)  # Server sends the first FIN.
                assert client.recv(1) == b""
                client.shutdown(socket.SHUT_WR)
                assert server.recv(1) == b""

    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
        if reuse:
            listener.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            listener.bind(address)
        except OSError as error:
            if reuse or error.errno != errno.EADDRINUSE:
                raise
            print(error)
        else:
            listener.listen(1)
            print("second bind ok")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reuse", action="store_true")
    demonstrate(parser.parse_args().reuse)
