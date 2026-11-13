"""Decode the signed session cookie after /login/google. Needs no provider access."""

import json
from unittest.mock import MagicMock, patch

from app import create_app

app = create_app({
    "TESTING": True, "SECRET_KEY": "test-only-secret",
    "PUBLIC_BASE_URL": "https://app.example",
    "GOOGLE_CLIENT_ID": "fake", "GOOGLE_CLIENT_SECRET": "fake",
    "GITHUB_CLIENT_ID": "fake", "GITHUB_CLIENT_SECRET": "fake",
})
discovery = MagicMock(status_code=200)
discovery.json.return_value = {
    "issuer": "https://accounts.google.com",
    "authorization_endpoint": "https://accounts.google.com/o/oauth2/v2/auth",
    "token_endpoint": "https://oauth2.googleapis.com/token",
    "jwks_uri": "https://www.googleapis.com/oauth2/v3/certs",
}
with app.test_client() as browser, patch(
    "requests.sessions.Session.request", return_value=discovery
):
    browser.get("/login/google", base_url="https://app.example")
    cookie = browser.get_cookie("session", domain="app.example")
    assert cookie is not None
    serializer = app.session_interface.get_signing_serializer(app)
    assert serializer is not None
    content = serializer.loads(cookie.value)

record = next(value for key, value in content.items() if key.startswith("_state_google_"))
record["data"].pop("url")  # the authorization URL repeats the other values
print(json.dumps(content, indent=2, sort_keys=True))
print("lifetime of the state record:", round(record["exp"] - content["attempt"]["started"]), "seconds")
