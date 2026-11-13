"""Reproduce state rejection without making a provider request."""

from unittest.mock import patch

from app import create_app

app = create_app({
    "TESTING": True, "SECRET_KEY": "test-only-secret",
    "PUBLIC_BASE_URL": "https://app.example",
    "GOOGLE_CLIENT_ID": "fake", "GOOGLE_CLIENT_SECRET": "fake",
    "GITHUB_CLIENT_ID": "fake", "GITHUB_CLIENT_SECRET": "fake",
})
with app.test_client() as browser:
    browser.get("/login/github", base_url="https://app.example")
    with browser.session_transaction(base_url="https://app.example") as saved:
        has_record = any(key.startswith("_state_github_") for key in saved)
    with patch("requests.sessions.Session.send") as network:
        result = browser.get(
            "/auth/github?code=unused&state=wrong",
            base_url="https://app.example",
        )
    print("saved state record:", has_record)
    print("callback status:", result.status_code)
    print("provider requests:", network.call_count)
    print("account status:", browser.get("/me", base_url="https://app.example").status_code)
