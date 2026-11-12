import hmac
import json

secret = b"demo-only-secret"
body = b'{"id":"evt_42","schema_version":1}'
timestamp = b"1794477600."
signature = hmac.new(secret, timestamp + body, "sha256").hexdigest()
# BUG: a transport wrapper re-encodes the signed payload with new whitespace.
sent = json.dumps(json.loads(body)).encode("utf-8")
expected = hmac.new(secret, timestamp + sent, "sha256").hexdigest()
print("same JSON:", json.loads(body) == json.loads(sent))
print("same bytes:", body == sent)
print("valid signature:", hmac.compare_digest(signature, expected))
sent = body
expected = hmac.new(secret, timestamp + sent, "sha256").hexdigest()
print("fixed:", hmac.compare_digest(signature, expected))
