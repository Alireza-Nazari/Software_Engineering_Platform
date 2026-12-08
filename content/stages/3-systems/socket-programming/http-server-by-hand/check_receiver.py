"""Deterministic checks of the real receiver; no network or sleeps required."""

import socket
from collections.abc import Callable
from unittest.mock import Mock, patch

from tiny_http import MAX_HEAD, RequestError, read_head

REQUEST = b"GET /health HTTP/1.1\r\nHost: localhost\r\n\r\n"


def source(chunks: list[bytes]) -> Mock:
    conn = Mock(spec=socket.socket)
    conn.recv.side_effect = chunks
    return conn


def check_splits() -> None:
    for cut in range(1, len(REQUEST)):
        conn = source([REQUEST[:cut], REQUEST[cut:]])
        assert read_head(conn) == (REQUEST[:-4], b"")
    conn = source([bytes([value]) for value in REQUEST])
    assert read_head(conn) == (REQUEST[:-4], b"")


def check_remainder() -> None:
    conn = source([REQUEST + b"NEXT", b"LATER"])
    assert read_head(conn) == (REQUEST[:-4], b"NEXT")
    assert conn.recv.call_count == 1


def check_limits() -> None:
    for terminated in (True, False):
        pending = bytearray(b"x" * (MAX_HEAD - 4) + (b"\r\n\r\n" if terminated else b"xxxx"))
        consumed = 0

        def receive(size: int) -> bytes:
            nonlocal consumed
            assert 0 < size <= min(2048, MAX_HEAD - consumed)
            # Short reads leave an awkward final capacity, exercising the cap.
            chunk = bytes(pending[:min(size, 1000)])
            del pending[:len(chunk)]
            consumed += len(chunk)
            return chunk

        conn = source([])
        conn.recv.side_effect = receive
        if terminated:
            assert read_head(conn) == (b"x" * (MAX_HEAD - 4), b"")
        else:
            try:
                read_head(conn)
            except RequestError as error:
                assert error.status == 431
            else:
                raise AssertionError("unterminated head at cap was accepted")
        assert consumed == MAX_HEAD


def check_eof() -> None:
    for chunks in ([b""], [b"GET /", b""], [REQUEST[:-1], b""]):
        conn = source(chunks)
        try:
            read_head(conn)
        except EOFError:
            assert conn.recv.call_count == len(chunks)
        else:
            raise AssertionError("incomplete head was accepted")


def check_deadline() -> None:
    conn = source([b"G", b"E"])
    # One start time and three loop checks: the deadline stays at 13.
    with patch("tiny_http.time.monotonic", side_effect=[10.0, 10.0, 12.0, 13.0]):
        try:
            read_head(conn)
        except TimeoutError:
            pass
        else:
            raise AssertionError("expired deadline was ignored")
    assert [call.args[0] for call in conn.settimeout.call_args_list] == [3.0, 1.0]
    assert conn.recv.call_count == 2


def check_socket_timeout() -> None:
    conn = source([])
    conn.recv.side_effect = TimeoutError("no bytes arrived")
    try:
        read_head(conn)
    except TimeoutError:
        assert conn.recv.call_count == 1
    else:
        raise AssertionError("socket timeout was swallowed")


def main() -> None:
    checks: list[tuple[str, Callable[[], None]]] = [
        ("every split and one-byte reads", check_splits),
        ("remainder and stop", check_remainder),
        ("exact limit and bounded reads", check_limits),
        ("EOF before completion", check_eof),
        ("decreasing deadline", check_deadline),
        ("socket timeout", check_socket_timeout),
    ]
    # Freeze elapsed time for checks that are about bytes, not scheduling.
    with patch("tiny_http.time.monotonic", return_value=10.0):
        for label, check in checks:
            check()
            print(f"{label}: passed")


if __name__ == "__main__":
    main()
