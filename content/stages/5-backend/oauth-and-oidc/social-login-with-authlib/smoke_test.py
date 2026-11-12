"""Exercise real Flask/Authlib code with fake provider HTTP responses.

No provider credentials, sockets, or external requests are used. These tests
check the client integration, not a real provider's configuration or UI.
"""

import base64
import hashlib
import io
import json
import time
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from urllib.parse import parse_qs, urlencode, urlsplit

from joserfc import jwt
from joserfc.jwk import RSAKey
from requests import PreparedRequest, Response
from requests.exceptions import Timeout

from app import create_app
from identity_store import local_user


class LoginTests(unittest.TestCase):
    def setUp(self) -> None:
        temporary = TemporaryDirectory(dir=Path(__file__).parent)
        self.addCleanup(temporary.cleanup)
        self.database = str(Path(temporary.name) / "identities.sqlite3")
        self.app = create_app({
            "TESTING": True, "SECRET_KEY": "test-only-not-a-deployment-secret",
            "PUBLIC_BASE_URL": "https://app.example",
            "DATABASE": self.database,
            "GOOGLE_CLIENT_ID": "google-lab", "GOOGLE_CLIENT_SECRET": "fake",
            "GITHUB_CLIENT_ID": "github-lab", "GITHUB_CLIENT_SECRET": "fake",
        })
        self.browser = self.app.test_client()
        self.key = RSAKey.generate_key(parameters={"kid": "lab-key"})
        self.query: dict[str, list[str]] = {}
        self.claim_overrides: dict[str, object] = {}
        self.profile: dict[str, object] = {"id": 42, "login": "ada", "email": None}
        self.omit_id_token = False
        self.wrong_signature = False
        self.profile_status = 200
        self.timeout = False
        self.exchanges = 0
        mock = patch("requests.sessions.Session.send", side_effect=self.send)
        mock.start()
        self.addCleanup(mock.stop)

    def send(self, request: PreparedRequest, **kwargs: object) -> Response:
        self.assertEqual(kwargs.get("timeout"), 5)
        url = request.url
        self.assertIsNotNone(url)
        payload: object
        status = 200
        if url == "https://accounts.google.com/.well-known/openid-configuration":
            payload = {
                "issuer": "https://accounts.google.com",
                "authorization_endpoint": "https://accounts.google.com/o/oauth2/v2/auth",
                "token_endpoint": "https://oauth2.googleapis.com/token",
                "jwks_uri": "https://www.googleapis.com/oauth2/v3/certs",
                "id_token_signing_alg_values_supported": ["RS256"],
            }
        elif url == "https://www.googleapis.com/oauth2/v3/certs":
            payload = {"keys": [self.key.as_dict()]}
        elif url in {"https://oauth2.googleapis.com/token",
                     "https://github.com/login/oauth/access_token"}:
            if self.timeout:
                raise Timeout("simulated provider timeout")
            self.exchanges += 1
            raw = request.body
            assert isinstance(raw, (str, bytes))
            body = parse_qs(raw.decode() if isinstance(raw, bytes) else raw)
            self.assertEqual(body["code"], ["lab-code"])
            self.assertEqual(body["redirect_uri"], self.query["redirect_uri"])
            verifier = body["code_verifier"][0]
            challenge = base64.urlsafe_b64encode(
                hashlib.sha256(verifier.encode()).digest()
            ).rstrip(b"=").decode()
            self.assertEqual([challenge], self.query["code_challenge"])
            token: dict[str, object] = {
                "access_token": "fake-access", "token_type": "Bearer",
                "expires_in": 3600,
            }
            if url == "https://oauth2.googleapis.com/token" and not self.omit_id_token:
                now = int(time.time())
                claims = {
                    "iss": "https://accounts.google.com", "sub": "42",
                    "aud": "google-lab", "iat": now, "exp": now + 300,
                    "nonce": self.query["nonce"][0],
                    **self.claim_overrides,
                }
                signing_key = RSAKey.generate_key() if self.wrong_signature else self.key
                token["id_token"] = jwt.encode(
                    {"alg": "RS256", "kid": "lab-key"}, claims, signing_key
                )
            payload = token
        elif url == "https://api.github.com/user":
            self.assertEqual(request.headers["Authorization"], "Bearer fake-access")
            payload, status = self.profile, self.profile_status
        else:
            raise AssertionError(f"Unexpected HTTP request: {request.method} {url}")
        response = Response()
        response.status_code = status
        response._content = json.dumps(payload).encode()
        response.headers["Content-Type"] = "application/json"
        response.request = request
        return response

    def start(self, provider: str) -> None:
        response = self.browser.get(f"/login/{provider}", base_url="https://app.example")
        self.assertEqual(response.status_code, 302)
        self.query = parse_qs(urlsplit(response.headers["Location"]).query)
        self.assertEqual(self.query["code_challenge_method"], ["S256"])
        self.assertIn("state", self.query)
        self.assertNotIn("client_secret", self.query)
        cookie = response.headers["Set-Cookie"]
        for attribute in ("Secure", "HttpOnly", "SameSite=Lax"):
            self.assertIn(attribute, cookie)

    def finish(self, provider: str, state: str | None = None) -> int:
        query = urlencode({"code": "lab-code", "state": state or self.query["state"][0]})
        response = self.browser.get(
            f"/auth/{provider}?{query}", base_url="https://app.example"
        )
        return response.status_code

    def assert_anonymous(self) -> None:
        self.assertEqual(self.browser.get("/me", base_url="https://app.example").status_code, 401)
        self.assertFalse(Path(self.database).exists())

    def test_google_success(self) -> None:
        self.start("google")
        self.assertEqual(self.finish("google"), 302)
        with self.browser.session_transaction(base_url="https://app.example") as saved:
            self.assertEqual(set(saved), {"user_id", "_permanent"})
        response = self.browser.get("/me", base_url="https://app.example")
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        assert isinstance(data, dict)
        self.assertIn("user_id", data)
        self.assertEqual(response.headers["Cache-Control"], "no-store")

    def test_github_private_email_and_repeat_login(self) -> None:
        self.start("github")
        self.assertEqual(self.finish("github"), 302)
        first = self.browser.get("/me", base_url="https://app.example").json
        self.profile["login"] = "new-name"
        self.start("github")
        self.assertEqual(self.finish("github"), 302)
        self.assertEqual(first, self.browser.get("/me", base_url="https://app.example").json)

    def test_wrong_state_before_exchange(self) -> None:
        self.start("google")
        self.assertEqual(self.finish("google", "unrelated"), 400)
        self.assertEqual(self.exchanges, 0)
        self.assert_anonymous()

    def test_callback_without_start(self) -> None:
        self.assertEqual(self.finish("github", "unrelated"), 400)
        self.assertEqual(self.exchanges, 0)
        self.assert_anonymous()

    def test_wrong_provider(self) -> None:
        self.start("google")
        self.assertEqual(self.finish("github"), 400)
        self.assertEqual(self.exchanges, 0)
        self.assert_anonymous()

    def test_denied_consent(self) -> None:
        self.start("github")
        query = urlencode({"error": "access_denied", "state": self.query["state"][0]})
        response = self.browser.get(f"/auth/github?{query}", base_url="https://app.example")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(self.exchanges, 0)
        self.assert_anonymous()

    def test_expired_attempt(self) -> None:
        self.start("github")
        with self.browser.session_transaction(base_url="https://app.example") as saved:
            saved["attempt"] = {"provider": "github", "started": time.time() - 601}
        self.assertEqual(self.finish("github"), 400)
        self.assertEqual(self.exchanges, 0)
        self.assert_anonymous()

    def test_invalid_claims(self) -> None:
        cases: list[dict[str, object]] = [
            {"nonce": "unrelated"}, {"aud": "another-client"},
            {"iss": "https://other.example"}, {"exp": int(time.time()) - 300},
        ]
        for overrides in cases:
            with self.subTest(overrides=overrides):
                self.claim_overrides = overrides
                self.start("google")
                self.assertEqual(self.finish("google"), 400)
                self.assert_anonymous()

    def test_invalid_signature(self) -> None:
        self.wrong_signature = True
        self.start("google")
        self.assertEqual(self.finish("google"), 400)
        self.assert_anonymous()

    def test_missing_id_token(self) -> None:
        self.omit_id_token = True
        self.start("google")
        self.assertEqual(self.finish("google"), 400)
        self.assert_anonymous()

    def test_profile_failure(self) -> None:
        self.profile_status = 503
        self.start("github")
        self.assertEqual(self.finish("github"), 400)
        self.assert_anonymous()

    def test_timeout(self) -> None:
        self.timeout = True
        self.start("github")
        self.assertEqual(self.finish("github"), 400)
        self.assert_anonymous()

    def test_callback_replay(self) -> None:
        self.start("github")
        self.assertEqual(self.finish("github"), 302)
        self.assertEqual(self.finish("github"), 400)
        self.assertEqual(self.exchanges, 1)

    def test_identity_namespaces(self) -> None:
        google = local_user(self.database, "https://accounts.google.com", "42")
        github = local_user(self.database, "github.com", "42")
        self.assertNotEqual(google, github)
        self.assertEqual(google, local_user(self.database, "https://accounts.google.com", "42"))


if __name__ == "__main__":
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(LoginTests)
    captured = io.StringIO()
    result = unittest.TextTestRunner(stream=captured).run(suite)
    if not result.wasSuccessful():
        print(captured.getvalue())
        raise SystemExit(1)
    print(f"{result.testsRun} integration tests passed (provider HTTP mocked).")
