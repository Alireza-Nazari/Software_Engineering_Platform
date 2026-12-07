"""Keep a loopback socket open for nc and lsof; echo one datagram."""

import socket


def main() -> None:
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as server:
        server.bind(("127.0.0.1", 0))
        server.settimeout(60.0)
        print("PORT:", server.getsockname()[1], flush=True)
        try:
            data, peer = server.recvfrom(64)
        except TimeoutError:
            print("no datagram within 60 seconds")
            return
        print("received:", data)
        print("payload bytes:", len(data))
        server.sendto(data.upper(), peer)


if __name__ == "__main__":
    main()
