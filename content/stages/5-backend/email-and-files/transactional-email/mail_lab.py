"""Offline receipt lab. Only postmark_https opens a network connection.

The demo injects a fake transport and never reads credentials or sends email.
"""

from collections.abc import Callable
from dataclasses import dataclass
from html import escape
from http.client import HTTPException, HTTPSConnection
import json
import socket
import ssl
from typing import TypeAlias


@dataclass(frozen=True)
class Message:
    sender: str
    recipient: str
    subject: str
    text: str
    html: str


def receipt(recipient: str, name: str, order_id: int, cents: int) -> Message:
    if any(char in recipient for char in "\r\n"):
        raise ValueError("recipient must be one header line")
    if order_id <= 0 or cents < 0:
        raise ValueError("invalid receipt values")
    amount = f"${cents // 100}.{cents % 100:02d}"
    url = f"https://shop.example/orders/{order_id}"
    return Message(
        sender="receipts@shop.example",
        recipient=recipient,
        subject=f"Receipt for order {order_id}",
        text=f"Hello {name},\nOrder {order_id}: {amount}\nView: {url}\n",
        html=(f"<p>Hello {escape(name)},</p>"
              f"<p>Order {order_id}: {amount}</p>"
              f'<p><a href="{url}">View order</a></p>'),
    )


def payloads(message: Message) -> dict[str, dict[str, object]]:
    """Return three JSON bodies and Mailgun form fields, not four wire formats."""
    return {
        "sendgrid": {
            "from": {"email": message.sender},
            "personalizations": [{"to": [{"email": message.recipient}]}],
            "subject": message.subject,
            "content": [
                {"type": "text/plain", "value": message.text},
                {"type": "text/html", "value": message.html},
            ],
        },
        "postmark": {
            "From": message.sender, "To": message.recipient,
            "Subject": message.subject, "TextBody": message.text,
            "HtmlBody": message.html, "MessageStream": "outbound",
        },
        "ses": {
            "FromEmailAddress": message.sender,
            "Destination": {"ToAddresses": [message.recipient]},
            "Content": {"Simple": {
                "Subject": {"Data": message.subject, "Charset": "UTF-8"},
                "Body": {
                    "Text": {"Data": message.text, "Charset": "UTF-8"},
                    "Html": {"Data": message.html, "Charset": "UTF-8"},
                },
            }},
        },
        "mailgun": {
            "from": message.sender, "to": message.recipient,
            "subject": message.subject, "text": message.text,
            "html": message.html,
        },
    }


@dataclass(frozen=True)
class Reply:
    status: int
    body: bytes


@dataclass(frozen=True)
class Submission:
    state: str
    provider_id: str | None = None


Transport: TypeAlias = Callable[[bytes, dict[str, str]], Reply]


class NotSent(Exception):
    """The failure happened before any request bytes left this process."""

    def __init__(self, state: str) -> None:
        super().__init__(state)
        self.state = state


def postmark_https(body: bytes, headers: dict[str, str]) -> Reply:
    """Production boundary: TLS validation is enabled by the standard library."""
    connection = HTTPSConnection("api.postmarkapp.com", timeout=10)
    try:
        try:
            connection.connect()
        except ssl.SSLCertVerificationError as error:
            raise NotSent("failed") from error  # bad certificate: needs a person
        except (socket.gaierror, ConnectionRefusedError) as error:
            raise NotSent("retry") from error  # never reached the provider
        connection.request("POST", "/email", body=body, headers=headers)
        response = connection.getresponse()
        return Reply(response.status, response.read())
    finally:
        connection.close()


def classify(status: int, body: bytes) -> Submission:
    """Turn one HTTP reply into accepted, failed, retry, or unknown."""
    if status == 429 or status == 503:
        return Submission("retry")  # 503: planned outage, documented as not processed
    if 400 <= status < 500:
        return Submission("failed")  # 401, 413, 415, 422 ...: repair, do not repeat
    if status != 200:
        return Submission("unknown")  # 500: "in most cases" lost, not guaranteed
    try:
        result = json.loads(body)
    except (ValueError, UnicodeError):
        return Submission("unknown")
    if not isinstance(result, dict):
        return Submission("unknown")
    error_code = result.get("ErrorCode")
    if type(error_code) is not int:
        return Submission("unknown")
    if error_code != 0:
        return Submission("failed")
    provider_id = result.get("MessageID")
    if not isinstance(provider_id, str) or not provider_id:
        return Submission("unknown")
    return Submission("accepted", provider_id)


def submit_postmark(message: Message, token: str, transport: Transport) -> Submission:
    body = json.dumps(payloads(message)["postmark"]).encode("utf-8")
    headers = {
        "Content-Type": "application/json", "Accept": "application/json",
        "X-Postmark-Server-Token": token,
    }
    try:
        reply = transport(body, headers)
    except NotSent as error:
        return Submission(error.state)
    except (OSError, HTTPException):
        # Deliberately conservative: a timeout or reset after the request may
        # hide an accepted message, so every other network error is unknown.
        return Submission("unknown")
    return classify(reply.status, reply.body)


class FakeTransport:
    """A test double that can lose a reply after accepting a message."""

    def __init__(self, *, lose_first_reply: bool = False) -> None:
        self.accepted: list[dict[str, object]] = []
        self.lose_first_reply = lose_first_reply

    def __call__(self, body: bytes, headers: dict[str, str]) -> Reply:
        assert headers["Content-Type"] == "application/json"
        self.accepted.append(json.loads(body))
        if self.lose_first_reply and len(self.accepted) == 1:
            raise TimeoutError("simulated lost reply")
        result = {"ErrorCode": 0, "MessageID": f"fake-{len(self.accepted)}"}
        return Reply(200, json.dumps(result).encode("utf-8"))


def main() -> None:
    message = receipt("ada@example.net", "Ada & Lin", 42, 1999)
    print(message.subject)
    for provider, body in payloads(message).items():
        print(provider + ": " + ", ".join(sorted(body)))

    normal = FakeTransport()
    result = submit_postmark(message, "fake-token", normal)
    print("normal:", result.state, result.provider_id)

    lost = FakeTransport(lose_first_reply=True)
    first = submit_postmark(message, "fake-token", lost)
    print("lost reply:", first.state, "accepted copies:", len(lost.accepted))
    second = submit_postmark(message, "fake-token", lost)
    print("blind retry:", second.state, "accepted copies:", len(lost.accepted))


if __name__ == "__main__":
    main()
