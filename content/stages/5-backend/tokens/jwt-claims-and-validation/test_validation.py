"""Deterministic rejection and acceptance tests for the pinned PyJWT lab.

Only this test harness freezes PyJWT's clock. The application uses real UTC time.
Run with: python -m unittest -q test_validation.py
"""

from datetime import datetime, timezone
import json
from secrets import token_bytes
import unittest
from unittest.mock import patch

import jwt

from jwt_profile import AUDIENCE, ISSUER, Principal, decode_access
from request_demo import read_order

NOW = 1_900_000_000


class ValidationTests(unittest.TestCase):
    def setUp(self) -> None:
        self.key = token_bytes(32)
        self.claims: dict[str, object] = {
            "iss": ISSUER, "sub": "user-42", "aud": AUDIENCE,
            "iat": NOW - 100, "exp": NOW + 100, "jti": "test-token-1",
        }

    def issue(self, claims: dict[str, object]) -> str:
        # Bypass issuer-side claim checks to test malformed, correctly signed input.
        payload = json.dumps(claims).encode("utf-8")
        return jwt.api_jws.encode(payload, self.key, algorithm="HS256")

    def decode_at(self, token: str, now: int = NOW) -> Principal:
        # Private clock patch: specific to PyJWT 2.15.1; other versions may break it.
        with patch("jwt.api_jwt.datetime") as clock:
            clock.now.return_value = datetime.fromtimestamp(now, timezone.utc)
            return decode_access(token, self.key)

    def test_valid_audience_forms(self) -> None:
        for audience in (AUDIENCE, ["reports-api", AUDIENCE]):
            with self.subTest(audience=audience):
                token = self.issue({**self.claims, "aud": audience})
                self.assertEqual(self.decode_at(token).subject, "user-42")

    def test_each_required_claim_missing_or_null(self) -> None:
        for name in self.claims:
            missing = {k: v for k, v in self.claims.items() if k != name}
            for claims in (missing, {**self.claims, name: None}):
                with self.subTest(name=name, claims=claims):
                    with self.assertRaises(jwt.MissingRequiredClaimError):
                        self.decode_at(self.issue(claims))

    def test_exact_issuer(self) -> None:
        for value in (ISSUER + "/", ISSUER + ".evil", "https://other.example.test", 42):
            with self.subTest(value=value):
                with self.assertRaises(jwt.InvalidIssuerError):
                    self.decode_at(self.issue({**self.claims, "iss": value}))

    def test_audience_rejections(self) -> None:
        for value in ("photos-api", "orders-api-admin", "ORDERS-API", [], [AUDIENCE, 42], 42):
            with self.subTest(value=value):
                with self.assertRaises(jwt.InvalidTokenError):
                    self.decode_at(self.issue({**self.claims, "aud": value}))

    def test_expiration_boundary(self) -> None:
        token = self.issue({**self.claims, "exp": NOW})
        self.assertEqual(self.decode_at(token, NOW - 1).subject, "user-42")
        for now in (NOW, NOW + 1):
            with self.subTest(now=now):
                with self.assertRaises(jwt.ExpiredSignatureError):
                    self.decode_at(token, now)

    def test_not_before_and_future_issuance(self) -> None:
        self.decode_at(self.issue({**self.claims, "nbf": NOW}))
        self.decode_at(self.issue({**self.claims, "iat": NOW}))
        for field in ("nbf", "iat"):
            with self.subTest(field=field):
                with self.assertRaises(jwt.ImmatureSignatureError):
                    self.decode_at(self.issue({**self.claims, field: NOW + 1}))

    def test_profile_types(self) -> None:
        replacements: list[tuple[str, object]] = [
            ("iat", str(NOW - 100)), ("exp", str(NOW + 100)),
            ("iat", float(NOW - 100)), ("exp", float(NOW + 100)),
            ("iat", True), ("exp", True), ("nbf", True), ("nbf", str(NOW)),
            ("sub", ""), ("sub", 42), ("jti", ""), ("jti", 42),
        ]
        for field, value in replacements:
            with self.subTest(field=field, value=value):
                with self.assertRaises(jwt.InvalidTokenError):
                    self.decode_at(self.issue({**self.claims, field: value}))

    def test_maximum_issued_lifetime(self) -> None:
        self.decode_at(self.issue({**self.claims, "exp": NOW + 200}))
        with self.assertRaisesRegex(jwt.InvalidTokenError, "lifetime"):
            self.decode_at(self.issue({**self.claims, "exp": NOW + 201}))

    def test_signature_and_algorithm(self) -> None:
        wrong_key = jwt.encode(self.claims, token_bytes(32), algorithm="HS256")
        with self.assertRaises(jwt.InvalidSignatureError):
            self.decode_at(wrong_key)
        for token in (
            jwt.encode(self.claims, key=None, algorithm="none"),
            jwt.encode(self.claims, token_bytes(48), algorithm="HS384"),
        ):
            with self.assertRaises(jwt.InvalidAlgorithmError):
                self.decode_at(token)

    def test_reusable_token_and_authorization(self) -> None:
        token = self.issue(self.claims)
        self.assertEqual(self.decode_at(token), self.decode_at(token))
        with patch("jwt.api_jwt.datetime") as clock:
            clock.now.return_value = datetime.fromtimestamp(NOW, timezone.utc)
            self.assertEqual(read_order(token, self.key, (ISSUER, "user-42")), 200)
            self.assertEqual(read_order(token, self.key, (ISSUER, "user-99")), 403)
            self.assertEqual(read_order("broken", self.key, (ISSUER, "user-42")), 401)

    def decode_with_options(self, claims: dict[str, object], **kwargs) -> dict:
        # The same version-specific private clock patch keeps boundaries exact.
        with patch("jwt.api_jwt.datetime") as clock:
            clock.now.return_value = datetime.fromtimestamp(NOW, timezone.utc)
            return jwt.decode(
                self.issue(claims), self.key, algorithms=["HS256"],
                issuer=ISSUER, audience=AUDIENCE,
                options={"strict_aud": True, "require": list(self.claims)},
                **kwargs,
            )

    def test_strict_audience_options(self) -> None:
        self.decode_with_options(self.claims)
        for audience in ([AUDIENCE], ["reports-api", AUDIENCE], "photos-api"):
            with self.subTest(audience=audience):
                with self.assertRaises(jwt.InvalidAudienceError):
                    self.decode_with_options({**self.claims, "aud": audience})
        missing = {k: v for k, v in self.claims.items() if k != "exp"}
        with self.assertRaises(jwt.MissingRequiredClaimError):
            self.decode_with_options(missing)

    def test_options_do_not_replace_profile(self) -> None:
        for field, value in (
            ("iat", str(NOW - 100)), ("exp", str(NOW + 100)),
            ("nbf", str(NOW)), ("sub", ""), ("jti", ""),
            ("exp", NOW + 201),
        ):
            with self.subTest(field=field, value=value):
                claims = {**self.claims, field: value}
                self.assertEqual(self.decode_with_options(claims)[field], value)
                with self.assertRaises(jwt.InvalidTokenError):
                    self.decode_at(self.issue(claims))

    def test_leeway_boundaries(self) -> None:
        for now, accepted in ((94, False), (95, True), (100, True),
                              (200, True), (204, True), (205, False)):
            with self.subTest(now=now):
                # Shift the illustrated nbf=100, exp=200 window to the frozen clock.
                claims = {**self.claims, "iat": NOW - now,
                          "nbf": NOW + 100 - now, "exp": NOW + 200 - now}
                if accepted:
                    self.decode_with_options(claims, leeway=5)
                else:
                    with self.assertRaises(jwt.InvalidTokenError):
                        self.decode_with_options(claims, leeway=5)

    def test_any_shared_key_holder_can_mint(self) -> None:
        # An API holding the HMAC key can claim the configured issuer too.
        token_minted_by_api = jwt.encode(self.claims, self.key, algorithm="HS256")
        self.assertEqual(self.decode_at(token_minted_by_api).issuer, ISSUER)


if __name__ == "__main__":
    unittest.main()
