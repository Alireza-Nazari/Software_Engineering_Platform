"""Send a synthetic email to loopback Mailpit and verify it through API v1."""

import json
import smtplib
import time
from email.message import EmailMessage
from email.utils import formatdate
from urllib.parse import urlencode
from urllib.request import urlopen
from uuid import uuid4


def main() -> None:
    marker = "lesson-" + uuid4().hex
    message = EmailMessage()
    message["From"] = "Academy <help@example.test>"
    message["To"] = "ada@example.test"
    message["Subject"] = marker
    message["Message-ID"] = f"<{marker}@example.test>"
    message["Date"] = formatdate(localtime=False)
    message.set_content("Reset link: https://example.test/reset?token=fake-token\n")
    message.add_alternative(
        '<p><a href="https://example.test/reset?token=fake-token">Reset</a></p>',
        subtype="html",
    )
    with smtplib.SMTP("127.0.0.1", 1025, timeout=5) as smtp:
        refused = smtp.send_message(
            message,
            from_addr="bounce@example.test",
            to_addrs=["ada@example.test"],
        )
    assert refused == {}, refused
    print("SMTP accepted:", not refused)

    base = "http://127.0.0.1:8025/api/v1"
    search = base + "/search?" + urlencode({"query": "subject:" + marker})
    # Poll only for this run, never another test's newest message.
    deadline = time.monotonic() + 5
    while True:
        with urlopen(search, timeout=2) as response:
            found = json.load(response)["messages"]
        if found:
            break
        if time.monotonic() >= deadline:
            raise AssertionError("Mailpit did not expose this message within 5 seconds")
        time.sleep(0.1)
    assert len(found) == 1
    with urlopen(base + "/message/" + found[0]["ID"], timeout=2) as response:
        captured = json.load(response)
    assert captured["From"]["Address"] == "help@example.test"
    assert [item["Address"] for item in captured["To"]] == ["ada@example.test"]
    assert captured["Subject"] == marker
    assert "token=fake-token" in captured["Text"]
    assert "token=fake-token" in captured["HTML"]
    print("API matched this run: True")
    print("sender and recipient: correct")
    print("plain text and HTML: correct")


if __name__ == "__main__":
    main()
