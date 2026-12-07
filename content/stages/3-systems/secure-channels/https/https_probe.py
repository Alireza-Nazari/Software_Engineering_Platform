"""Make one verified HTTPS request without following redirects."""

import argparse
import http.client
import ssl


def probe(cafile: str | None = None) -> None:
    context = ssl.create_default_context(cafile=cafile)
    context.set_alpn_protocols(["http/1.1"])
    connection = http.client.HTTPSConnection(
        "example.com", timeout=10, context=context
    )
    try:
        connection.connect()
        assert connection.sock is not None
        print("TLS:", connection.sock.version())
        connection.request("GET", "/")
        response = connection.getresponse()
        print("status:", response.status)
        print("body is nonempty:", bool(response.read(64)))
    finally:
        connection.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cafile", help="Path to an intentionally trusted CA bundle")
    args = parser.parse_args()
    probe(args.cafile)
