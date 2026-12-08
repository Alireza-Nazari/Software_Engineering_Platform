"""Deterministic checks: python3 -B test_echo.py (no third-party packages)."""

import contextlib
import io
import selectors
import socket
import time
from typing import cast
from unittest.mock import patch

import selectors_echo
from selectors_echo import CHUNK, LIMIT, READ, WRITE, Client, EchoServer, demo
from selectors_echo import flush_once, interest


class Sender:
    def __init__(self, outcome: int | OSError) -> None:
        self.outcome = outcome
        self.offered = b""

    def send(self, data: bytearray) -> int:
        self.offered = bytes(data)
        if isinstance(self.outcome, OSError):
            raise self.outcome
        return self.outcome


def test_short_send() -> None:
    pending = bytearray(b"birch")
    sender = Sender(2)
    assert flush_once(cast(socket.socket, sender), pending) == 2
    assert sender.offered == b"birch"
    assert pending == b"rch"


def test_would_block() -> None:
    pending = bytearray(b"birch")
    sender = Sender(BlockingIOError())
    assert flush_once(cast(socket.socket, sender), pending) == 0
    assert pending == b"birch"


def test_full_send() -> None:
    pending = bytearray(b"birch")
    assert flush_once(cast(socket.socket, Sender(5)), pending) == 5
    assert not pending


def test_empty_queue() -> None:
    sender = Sender(BrokenPipeError())
    assert flush_once(cast(socket.socket, sender), bytearray()) == 0
    assert sender.offered == b""


def test_zero_send() -> None:
    pending = bytearray(b"x")
    try:
        flush_once(cast(socket.socket, Sender(0)), pending)
    except ConnectionError:
        assert pending == b"x"
    else:
        raise AssertionError("zero send must fail this connection")


def test_broken_pipe() -> None:
    pending = bytearray(b"x")
    try:
        flush_once(cast(socket.socket, Sender(BrokenPipeError())), pending)
    except BrokenPipeError:
        assert pending == b"x"
    else:
        raise AssertionError("the service handler must see fatal send errors")


def test_interest_states() -> None:
    assert interest(Client()) == READ
    assert interest(Client(bytearray(b"x"))) == READ | WRITE
    assert interest(Client(bytearray(b"x"), eof=True)) == WRITE
    assert interest(Client(eof=True)) == 0
    full = Client(bytearray(b"x" * LIMIT))
    assert interest(full) == WRITE
    del full.pending[:1]
    assert interest(full) == READ | WRITE


def test_private_buffers() -> None:
    first, second = Client(), Client()
    first.pending.extend(b"one")
    assert not second.pending
    assert first.pending is not second.pending


def test_read_budget_and_eof() -> None:
    server = EchoServer()
    local, peer = socket.socketpair()
    try:
        local.setblocking(False)
        peer.settimeout(2)
        client = Client(bytearray(b"x" * (LIMIT - 2)))
        server.selector.register(local, READ | WRITE, data=client)
        server.clients[local] = client
        peer.sendall(b"abc")
        server.service(local, client, READ)
        assert len(client.pending) == LIMIT
        assert client.pending[-2:] == b"ab"
        assert server.selector.get_key(local).events == WRITE
        server.service(local, client, READ)
        assert len(client.pending) == LIMIT  # No recv(0), no false EOF.
        assert not client.eof
        client.pending.clear()  # Model the output having drained.
        server.service(local, client, READ)
        assert client.pending == b"c"
        peer.shutdown(socket.SHUT_WR)
        server.service(local, client, READ)
        assert client.eof
        assert server.selector.get_key(local).events == WRITE
        server.service(local, client, WRITE)
        assert local not in server.clients
        assert peer.recv(CHUNK) == b"c"
        assert peer.recv(CHUNK) == b""
    finally:
        peer.close()
        server.close()
        local.close()


def test_read_would_block_preserves_state() -> None:
    server = EchoServer()
    local, peer = socket.socketpair()
    try:
        local.setblocking(False)
        client = Client(bytearray(b"birch"))
        server.selector.register(local, READ | WRITE, data=client)
        server.clients[local] = client
        server.service(local, client, READ)  # Peer has sent nothing.
        assert client.pending == b"birch"
        assert not client.eof
        key = server.selector.get_key(local)
        assert key.events == READ | WRITE
        assert key.data is client
    finally:
        peer.close()
        server.close()
        local.close()


def test_combined_event_reads_and_writes() -> None:
    server = EchoServer()
    local, peer = socket.socketpair()
    try:
        local.setblocking(False)
        peer.settimeout(2)
        client = Client(bytearray(b"old"))
        server.selector.register(local, READ | WRITE, data=client)
        server.clients[local] = client
        peer.sendall(b"new")
        with patch.object(selectors_echo, "flush_once", wraps=flush_once) as send:
            server.service(local, client, READ | WRITE)
        assert send.call_count == 1
        received = bytearray()
        deadline = time.monotonic() + 2
        while client.pending:
            assert time.monotonic() < deadline, "write timed out"
            server.service(local, client, WRITE)
        while len(received) < 6:
            chunk = peer.recv(6 - len(received))
            assert chunk
            received.extend(chunk)
        assert received == b"oldnew"
        assert server.selector.get_key(local).events == READ
        assert server.selector.get_key(local).data is client
    finally:
        peer.close()
        server.close()
        local.close()


def test_write_would_block_keeps_registration() -> None:
    server = EchoServer()
    local, peer = socket.socketpair()
    try:
        local.setblocking(False)
        client = Client(bytearray(b"oak"), eof=True)
        server.selector.register(local, WRITE, data=client)
        server.clients[local] = client
        # Force congestion without depending on OS send-buffer sizes.
        with patch.object(selectors_echo, "flush_once", return_value=0):
            server.service(local, client, WRITE)
        assert client.pending == b"oak"
        assert server.selector.get_key(local).events == WRITE
        assert server.selector.get_key(local).data is client
    finally:
        peer.close()
        server.close()
        local.close()


def test_fatal_send_removes_only_failed_client() -> None:
    server = EchoServer()
    pairs = [socket.socketpair(), socket.socketpair()]
    try:
        for local, peer in pairs:
            local.setblocking(False)
            client = Client(bytearray(b"reply"))
            server.selector.register(local, READ | WRITE, data=client)
            server.clients[local] = client
        failed, healthy = (pair[0] for pair in pairs)
        with patch.object(selectors_echo, "flush_once", side_effect=BrokenPipeError):
            server.service(failed, server.clients[failed], WRITE)
        assert failed.fileno() == -1
        assert failed not in server.clients
        assert len(server.selector.get_map()) == 2  # Listener and healthy client.
        assert server.clients[healthy].pending == b"reply"
        assert server.selector.get_key(healthy).data is server.clients[healthy]
    finally:
        server.close()
        for local, peer in pairs:
            local.close()
            peer.close()


def test_admission_limit_and_nonblocking_accept() -> None:
    server = EchoServer()
    peers: list[socket.socket] = []
    try:
        assert not server.listener.getblocking()
        with patch.object(selectors_echo, "MAX_CLIENTS", 1):
            for _ in range(2):
                peers.append(socket.create_connection(server.address, timeout=2))
            deadline = time.monotonic() + 2
            while not server.clients:
                assert time.monotonic() < deadline, "accept timed out"
                server.step(0.01)
            accepted = next(iter(server.clients))
            assert not accepted.getblocking()
            # The next event rejects the extra peer instead of admitting it.
            server.step(1)
            assert peers[1].recv(1) == b""
            assert list(server.clients) == [accepted]
            assert len(server.selector.get_map()) == 2
    finally:
        for peer in peers:
            peer.close()
        server.close()


def test_close_releases_all_resources() -> None:
    server = EchoServer()
    local, peer = socket.socketpair()
    try:
        local.setblocking(False)
        client = Client()
        server.selector.register(local, READ, data=client)
        server.clients[local] = client
        server.close()
        server.close()  # Repeated cleanup is harmless.
        assert not server.clients
        assert local.fileno() == -1
        assert server.listener.fileno() == -1
        assert not server.selector.get_map()
    finally:
        peer.close()
        server.close()
        local.close()


def test_three_clients() -> None:
    output = io.StringIO()
    with contextlib.redirect_stdout(output):
        demo()
    assert output.getvalue() == (
        "B: birch\nC: cedar\n"
        "A stayed connected while B and C finished\nremaining clients: 0\n"
    )


def test_stream_larger_than_queue_limit() -> None:
    server = EchoServer()
    peer = socket.create_connection(server.address, timeout=2)
    try:
        peer.setblocking(False)
        payload = bytes(range(256)) * 256  # 64 KiB, four times the queue cap.
        sent = 0
        received = bytearray()
        ended_input = False
        deadline = time.monotonic() + 5
        while True:
            assert time.monotonic() < deadline, "stream exchange timed out"
            if sent < len(payload):
                try:
                    count = peer.send(payload[sent:sent + 3073])
                except BlockingIOError:
                    pass
                else:
                    assert count > 0
                    sent += count
            elif not ended_input:
                peer.shutdown(socket.SHUT_WR)
                ended_input = True
            server.step(0.001)
            assert all(len(c.pending) <= LIMIT for c in server.clients.values())
            try:
                chunk = peer.recv(701)
            except BlockingIOError:
                continue
            if not chunk:
                break
            received.extend(chunk)
        assert ended_input
        assert received == payload
        assert not server.clients
    finally:
        peer.close()
        server.close()


def test_socket_creation_failure_closes_selector() -> None:
    selector = selectors.DefaultSelector()
    with patch.object(selectors, "DefaultSelector", return_value=selector):
        with patch.object(socket, "socket", side_effect=OSError("no descriptors")):
            try:
                EchoServer()
            except OSError:
                assert selector.get_map() is None
            else:
                raise AssertionError("socket creation failure must propagate")


def main() -> None:
    tests = [test_short_send, test_would_block, test_full_send, test_empty_queue,
             test_zero_send, test_broken_pipe, test_interest_states,
             test_private_buffers, test_read_budget_and_eof,
             test_read_would_block_preserves_state,
             test_combined_event_reads_and_writes,
             test_write_would_block_keeps_registration,
             test_fatal_send_removes_only_failed_client,
             test_admission_limit_and_nonblocking_accept,
             test_close_releases_all_resources, test_three_clients,
             test_stream_larger_than_queue_limit,
             test_socket_creation_failure_closes_selector]
    for test in tests:
        test()
    print(f"{len(tests)} checks passed")


if __name__ == "__main__":
    main()
