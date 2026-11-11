"""Run the lesson's creation and no-content response example with Python 3.13."""

import json


def success_response(created: bool) -> tuple[int, dict[str, str], bytes]:
    if not created:
        return 204, {}, b""
    body = json.dumps({"id": 7}, separators=(",", ":")).encode("utf-8")
    headers = {
        "Location": "/orders/7",
        "Content-Type": "application/json",
        "Content-Length": str(len(body)),
    }
    return 201, headers, body


if __name__ == "__main__":
    for created in (True, False):
        status, headers, body = success_response(created)
        print(status, headers, repr(body))
        if status == 204:
            assert body == b"" and "Content-Length" not in headers
        else:
            assert int(headers["Content-Length"]) == len(body)
