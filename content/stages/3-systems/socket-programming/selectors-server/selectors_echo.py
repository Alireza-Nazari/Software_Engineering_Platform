"""Bounded byte echo server and finite, single-threaded loopback demonstration."""

import selectors
import socket
import time
from dataclasses import dataclass, field

READ = selectors.EVENT_READ
WRITE = selectors.EVENT_WRITE
CHUNK = 1024
LIMIT = 16 * 1024
MAX_CLIENTS = 32


@dataclass
class Client:
    pending: bytearray = field(default_factory=bytearray)
    eof: bool = False


def interest(client: Client) -> int:
    mask = 0
    if not client.eof and len(client.pending) < LIMIT:
        mask |= READ
    if client.pending:
        mask |= WRITE
    return mask


def flush_once(sock: socket.socket, pending: bytearray) -> int:
    if not pending:
        return 0
    try:
        sent = sock.send(pending)
    except BlockingIOError:
        return 0
    if sent == 0:
        raise ConnectionError("send made no progress")
    del pending[:sent]
    return sent


class EchoServer:
    def __init__(self) -> None:
        self.selector = selectors.DefaultSelector()
        try:
            self.listener = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        except OSError:
            self.selector.close()
            raise
        self.clients: dict[socket.socket, Client] = {}
        self.closed = False
        try:
            self.listener.bind(("127.0.0.1", 0))
            self.listener.listen(32)
            self.listener.setblocking(False)
            self.selector.register(self.listener, READ, data=None)
        except BaseException:
            self.listener.close()
            self.selector.close()
            raise

    @property
    def address(self) -> tuple[str, int]:
        host, port = self.listener.getsockname()
        return str(host), int(port)

    def accept_one(self) -> None:
        try:
            sock, _ = self.listener.accept()
        except (BlockingIOError, ConnectionAbortedError):
            return
        if len(self.clients) >= MAX_CLIENTS:
            sock.close()
            return
        try:
            sock.setblocking(False)
            client = Client()
            self.selector.register(sock, READ, data=client)
            self.clients[sock] = client
        except BaseException:
            sock.close()
            raise

    def drop(self, sock: socket.socket) -> None:
        try:
            self.selector.unregister(sock)
        finally:
            self.clients.pop(sock)
            sock.close()

    def service(self, sock: socket.socket, client: Client, mask: int) -> None:
        try:
            if mask & READ and not client.eof and len(client.pending) < LIMIT:
                room = min(CHUNK, LIMIT - len(client.pending))
                try:
                    chunk = sock.recv(room)
                except BlockingIOError:
                    pass
                else:
                    if chunk:
                        client.pending.extend(chunk)
                    else:
                        client.eof = True
            if mask & WRITE and client.pending:
                flush_once(sock, client.pending)
        except OSError:
            # A failed connection must not stop other clients.
            self.drop(sock)
            return
        wanted = interest(client)
        if wanted:
            self.selector.modify(sock, wanted, data=client)
        else:
            self.drop(sock)

    def step(self, timeout: float = 0.1) -> None:
        for key, mask in self.selector.select(timeout):
            sock = key.fileobj
            assert isinstance(sock, socket.socket)
            if key.data is None:
                self.accept_one()
            else:
                assert isinstance(key.data, Client)
                self.service(sock, key.data, mask)

    def close(self) -> None:
        if self.closed:
            return
        for sock in list(self.clients):
            self.drop(sock)
        self.selector.unregister(self.listener)
        self.listener.close()
        self.selector.close()
        self.closed = True


def demo() -> None:
    server = EchoServer()
    peers: list[socket.socket] = []
    try:
        for _ in range(3):
            peers.append(socket.create_connection(server.address, timeout=2))
        deadline = time.monotonic() + 5
        while len(server.clients) < 3:
            if time.monotonic() >= deadline:
                raise TimeoutError("accept deadline")
            server.step()

        # A stays silent while B and C both exchange bytes.
        for peer, payload in zip(peers[1:], (b"birch", b"cedar"), strict=True):
            peer.sendall(payload)
            peer.shutdown(socket.SHUT_WR)
            peer.setblocking(False)
        received = [bytearray(), bytearray()]
        done: set[int] = set()
        while len(done) < 2:
            if time.monotonic() >= deadline:
                raise TimeoutError("echo deadline")
            server.step()
            for index, peer in enumerate(peers[1:]):
                if index in done:
                    continue
                try:
                    chunk = peer.recv(CHUNK)
                except BlockingIOError:
                    continue
                if chunk:
                    received[index].extend(chunk)
                else:
                    done.add(index)
        assert received == [b"birch", b"cedar"]
        assert len(server.clients) == 1
        print("B:", received[0].decode("ascii"))
        print("C:", received[1].decode("ascii"))
        print("A stayed connected while B and C finished")

        peers[0].shutdown(socket.SHUT_WR)
        while server.clients:
            if time.monotonic() >= deadline:
                raise TimeoutError("cleanup deadline")
            server.step()
        print("remaining clients:", len(server.clients))
    finally:
        for peer in peers:
            peer.close()
        server.close()


if __name__ == "__main__":
    demo()
