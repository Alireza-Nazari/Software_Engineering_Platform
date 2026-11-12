import hmac
from urllib.request import Request


def sign(secret: bytes, timestamp: int, body: bytes) -> str:
    message = str(timestamp).encode("ascii") + b"." + body
    return hmac.new(secret, message, "sha256").hexdigest()


secret = b"demo-only-secret-never-use-in-production"
body = b'{"id":"evt_42","type":"order.shipped"}'
timestamp = 1794477600
signature = sign(secret, timestamp, body)
request = Request(
    "https://warehouse.example/hooks",
    data=body,
    headers={
        "Content-Type": "application/json",
        "Webhook-Signature": f"t={timestamp},v1={signature}",
    },
    method="POST",
)
print("method:", request.get_method())
print("body preserved:", request.data == body)
print("signature:", signature)
print("valid:", hmac.compare_digest(signature, sign(secret, timestamp, body)))
print("changed body:", hmac.compare_digest(
    signature, sign(secret, timestamp, body.replace(b"42", b"43"))
))
print("new attempt signature:", sign(secret, timestamp + 60, body) != signature)
