"""Contract and failure tests; no live provider requests or credentials."""

import json
import socket
import ssl
from html import escape
from html.parser import HTMLParser
from http.client import RemoteDisconnected
import unittest
from unittest.mock import patch
from urllib.parse import urlsplit

from mail_lab import FakeTransport, NotSent, Reply, payloads, postmark_https, receipt, submit_postmark


class ReceiptTests(unittest.TestCase):
    def test_rendering_preserves_text_and_escapes_html(self) -> None:
        message = receipt("ada@example.net", '<b>Ada & "Lin"</b>', 42, 1999)
        self.assertIn('<b>Ada & "Lin"</b>', message.text)
        self.assertIn("&lt;b&gt;Ada &amp; &quot;Lin&quot;&lt;/b&gt;", message.html)
        self.assertNotIn("<b>", message.html)
        self.assertIn("$19.99", message.text)
        self.assertIn('href="https://shop.example/orders/42"', message.html)

    def test_links_use_trusted_origin_not_escaped_customer_url(self) -> None:
        class Links(HTMLParser):
            def __init__(self) -> None:
                super().__init__()
                self.hrefs: list[str] = []

            def handle_starttag(self, tag, attrs) -> None:
                if tag == "a":
                    self.hrefs.append(dict(attrs)["href"])

        customer_url = 'javascript:alert("customer")'
        escaped = escape(customer_url)
        self.assertIn("&quot;", escaped)  # Syntax is escaped; the scheme survives.
        wrong = Links()
        wrong.feed(f'<a href="{escaped}">View order</a>')
        self.assertEqual(wrong.hrefs, [customer_url])
        self.assertEqual(urlsplit(wrong.hrefs[0]).scheme, "javascript")

        message = receipt("ada@example.net", "Ada", 42, 1999)
        right = Links()
        right.feed(message.html)
        self.assertEqual(right.hrefs, ["https://shop.example/orders/42"])
        self.assertEqual(urlsplit(right.hrefs[0]).scheme, "https")
        self.assertIn("View: " + right.hrefs[0], message.text)

    def test_zero_and_large_amounts_remain_exact(self) -> None:
        for cents, amount in [(0, "$0.00"), (1, "$0.01"), (10**18 + 1, "$10000000000000000.01")]:
            self.assertIn(amount, receipt("a@example.net", "Ada", 1, cents).text)

    def test_rejects_header_injection_and_invalid_order_values(self) -> None:
        for recipient in ["a@example.net\nBcc: b@example.net", "a@example.net\rBcc: b@example.net"]:
            with self.assertRaises(ValueError):
                receipt(recipient, "Ada", 42, 100)
        for order_id, cents in [(0, 100), (-1, 100), (1, -1)]:
            with self.assertRaises(ValueError):
                receipt("a@example.net", "Ada", order_id, cents)

    def test_provider_mapping_preserves_one_recipient_and_both_bodies(self) -> None:
        message = receipt("ada@example.net", "Ada", 42, 1999)
        bodies = json.loads(json.dumps(payloads(message)))
        grid = bodies["sendgrid"]
        self.assertEqual(grid["personalizations"], [{"to": [{"email": message.recipient}]}])
        self.assertEqual([part["value"] for part in grid["content"]], [message.text, message.html])
        postmark = bodies["postmark"]
        self.assertEqual(postmark["To"], message.recipient)
        self.assertEqual(postmark["TextBody"], message.text)
        self.assertEqual(postmark["HtmlBody"], message.html)
        ses = bodies["ses"]
        self.assertEqual(ses["Destination"]["ToAddresses"], [message.recipient])
        self.assertEqual(ses["Content"]["Simple"]["Body"]["Html"]["Data"], message.html)
        self.assertEqual(ses["Content"]["Simple"]["Body"]["Text"]["Data"], message.text)
        gun = bodies["mailgun"]
        self.assertEqual(gun["to"], message.recipient)
        self.assertEqual((gun["text"], gun["html"]), (message.text, message.html))


class SubmissionTests(unittest.TestCase):
    def test_acceptance_preserves_provider_id(self) -> None:
        result = submit_postmark(receipt("a@example.net", "Ada", 1, 0), "fake-token", FakeTransport())
        self.assertEqual((result.state, result.provider_id), ("accepted", "fake-1"))

    def test_response_contract_and_errors(self) -> None:
        cases = [
            (Reply(401, b"{}"), "failed"),
            (Reply(422, b'{"ErrorCode":300}'), "failed"),
            (Reply(429, b"{}"), "retry"),
            (Reply(503, b"{}"), "retry"),
            (Reply(500, b"{}"), "unknown"),
            (Reply(502, b"{}"), "unknown"),
            (Reply(200, b"not-json"), "unknown"),
            (Reply(200, b"[]"), "unknown"),
            (Reply(200, b"{}"), "unknown"),
            (Reply(200, b'{"ErrorCode":null}'), "unknown"),
            (Reply(200, b'{"ErrorCode":false,"MessageID":"fake"}'), "unknown"),
            (Reply(200, b'{"ErrorCode":"0","MessageID":"fake"}'), "unknown"),
            (Reply(200, b'{"ErrorCode":300}'), "failed"),
            (Reply(200, b'{"ErrorCode":0}'), "unknown"),
            (Reply(200, b'{"ErrorCode":0,"MessageID":""}'), "unknown"),
        ]
        for reply, expected in cases:
            with self.subTest(reply=reply):
                def transport(body: bytes, headers: dict[str, str]) -> Reply:
                    return reply
                result = submit_postmark(receipt("a@example.net", "Ada", 1, 0), "fake-token", transport)
                self.assertEqual(result.state, expected)
                self.assertIsNone(result.provider_id)

    def test_timeout_after_acceptance_can_duplicate(self) -> None:
        fake = FakeTransport(lose_first_reply=True)
        message = receipt("a@example.net", "Ada", 1, 0)
        self.assertEqual(submit_postmark(message, "fake-token", fake).state, "unknown")
        self.assertEqual(len(fake.accepted), 1)
        self.assertEqual(submit_postmark(message, "fake-token", fake).state, "accepted")
        self.assertEqual(len(fake.accepted), 2)
        self.assertEqual(fake.accepted[0], fake.accepted[1])

    def test_token_stays_in_header_and_body_is_utf8_json(self) -> None:
        def inspect(body: bytes, headers: dict[str, str]) -> Reply:
            self.assertEqual(headers["X-Postmark-Server-Token"], "fake-secret")
            self.assertNotIn(b"fake-secret", body)
            self.assertIn("Zoë", json.loads(body)["TextBody"])
            return Reply(200, b'{"ErrorCode":0,"MessageID":"fake-id"}')
        self.assertEqual(submit_postmark(receipt("a@example.net", "Zoë", 1, 0), "fake-secret", inspect).state, "accepted")

    def test_https_transport_uses_timeout_and_closes(self) -> None:
        with patch("mail_lab.HTTPSConnection") as constructor:
            connection = constructor.return_value
            response = connection.getresponse.return_value
            response.status = 200
            response.read.return_value = b"fixture"
            self.assertEqual(postmark_https(b"body", {"Accept": "application/json"}), Reply(200, b"fixture"))
            constructor.assert_called_once_with("api.postmarkapp.com", timeout=10)
            connection.request.assert_called_once_with("POST", "/email", body=b"body", headers={"Accept": "application/json"})
            connection.close.assert_called_once()

    def test_https_transport_closes_on_failure(self) -> None:
        for failure in (TimeoutError, RemoteDisconnected):
            with self.subTest(failure=failure), patch("mail_lab.HTTPSConnection") as constructor:
                connection = constructor.return_value
                connection.getresponse.side_effect = failure
                message = receipt("a@example.net", "Ada", 1, 0)
                self.assertEqual(submit_postmark(message, "fake-token", postmark_https).state, "unknown")
                connection.close.assert_called_once()

    def test_connect_failures_are_known_not_sent(self) -> None:
        cases = [
            (ConnectionRefusedError, "retry"),
            (socket.gaierror, "retry"),
            (ssl.SSLCertVerificationError, "failed"),
        ]
        for failure, expected in cases:
            with self.subTest(failure=failure), patch("mail_lab.HTTPSConnection") as constructor:
                connection = constructor.return_value
                connection.connect.side_effect = failure
                message = receipt("a@example.net", "Ada", 1, 0)
                with self.assertRaises(NotSent):
                    postmark_https(b"body", {})
                self.assertEqual(submit_postmark(message, "fake-token", postmark_https).state, expected)
                connection.request.assert_not_called()
                self.assertEqual(connection.close.call_count, 2)


if __name__ == "__main__":
    suite = unittest.defaultTestLoader.loadTestsFromModule(__import__(__name__))
    result = unittest.TestResult()
    suite.run(result)
    if not result.wasSuccessful():
        for test, detail in result.failures + result.errors:
            print(test, detail)
        raise SystemExit(1)
    print(f"Passed {result.testsRun} offline tests.")
