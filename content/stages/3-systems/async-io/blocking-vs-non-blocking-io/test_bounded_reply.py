"""Regression checks for the laboratory's size limit and overall deadline."""

import socket
import unittest
from unittest.mock import Mock, call, patch

from bounded_reply import receive_reply


class ReplyTests(unittest.TestCase):
    def test_reply_sizes_with_real_sockets(self):
        for payload, limit in [(b"", 0), (b"OK\n", 16), (b"X" * 16, 16)]:
            with self.subTest(payload=payload, limit=limit):
                reader, writer = socket.socketpair()
                with reader, writer:
                    writer.sendall(payload)
                    writer.shutdown(socket.SHUT_WR)
                    self.assertEqual(receive_reply(reader, limit), payload)

    def test_oversized_replies_with_real_sockets(self):
        for payload, limit in [(b"X", 0), (b"X" * 17, 16)]:
            with self.subTest(limit=limit):
                reader, writer = socket.socketpair()
                with reader, writer:
                    writer.sendall(payload)
                    writer.shutdown(socket.SHUT_WR)
                    with self.assertRaises(ValueError):
                        receive_reply(reader, limit)

    def test_negative_limit_does_not_read(self):
        reader = Mock(spec=socket.socket)
        with self.assertRaises(ValueError):
            receive_reply(reader, -1)
        reader.recv.assert_not_called()

    def test_trickle_does_not_restart_the_deadline(self):
        reader = Mock(spec=socket.socket)
        reader.recv.side_effect = [b"A", b"B"]
        clock = [10.0, 10.0, 10.75, 11.0, 11.75, 12.0]
        with patch("time.monotonic", side_effect=clock):
            with self.assertRaises(TimeoutError):
                receive_reply(reader, 16)
        self.assertEqual(reader.settimeout.call_args_list, [call(2.0), call(1.0)])
        self.assertEqual(reader.recv.call_count, 2)

    def test_result_observed_at_or_after_deadline_is_rejected(self):
        for chunk in (b"", b"OK"):
            for observed in (12.0, 12.1):
                with self.subTest(chunk=chunk, observed=observed):
                    reader = Mock(spec=socket.socket)
                    reader.recv.return_value = chunk
                    with patch("time.monotonic", side_effect=[10.0, 11.0, observed]):
                        with self.assertRaises(TimeoutError):
                            receive_reply(reader, 16)
                    reader.recv.assert_called_once_with(17)

    def test_socket_timeout_propagates(self):
        reader = Mock(spec=socket.socket)
        failure = TimeoutError("read timed out")
        reader.recv.side_effect = failure
        with patch("time.monotonic", side_effect=[10.0, 10.0]):
            with self.assertRaises(TimeoutError) as caught:
                receive_reply(reader, 16)
        self.assertIs(caught.exception, failure)
        reader.recv.assert_called_once_with(17)


if __name__ == "__main__":
    unittest.main()
