"""Two-provider login laboratory. Run smoke_test.py without credentials."""

import os
import time
from datetime import timedelta
from pathlib import Path

from authlib.integrations.base_client import OAuthError
from authlib.integrations.flask_client import OAuth
from flask import Flask, Response, abort, jsonify, make_response, redirect, session
from joserfc.errors import JoseError
from requests.exceptions import RequestException

from identity_store import local_user


def create_app(settings: dict[str, object] | None = None) -> Flask:
    app = Flask(__name__)
    app.config.update(
        SECRET_KEY=os.environ.get("APP_SECRET"),
        PUBLIC_BASE_URL=os.environ.get("PUBLIC_BASE_URL", "http://127.0.0.1:5000"),
        DATABASE=str(Path(__file__).with_name("users.sqlite3")),
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_SECURE=os.environ.get("LOCAL_HTTP") != "1",
        PERMANENT_SESSION_LIFETIME=timedelta(minutes=30),
    )
    for provider in ("GOOGLE", "GITHUB"):
        for suffix in ("CLIENT_ID", "CLIENT_SECRET"):
            name = f"{provider}_{suffix}"
            app.config[name] = os.environ.get(name)
    if settings:
        app.config.update(settings)
    required = ("SECRET_KEY", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET",
                "GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET")
    if any(not app.config[name] for name in required):
        raise ValueError("Configure the app secret and both provider credentials")
    base = str(app.config["PUBLIC_BASE_URL"]).rstrip("/")
    if not base.startswith("https://") and not (
        base == "http://127.0.0.1:5000" and not app.config["SESSION_COOKIE_SECURE"]
    ):
        raise ValueError("Use HTTPS except for the explicit loopback HTTP lab")

    oauth = OAuth(app)
    common = {"code_challenge_method": "S256", "default_timeout": 5}
    oauth.register(
        "google",
        server_metadata_url="https://accounts.google.com/.well-known/openid-configuration",
        client_kwargs={**common, "scope": "openid profile email"},
    )
    oauth.register(
        "github",
        authorize_url="https://github.com/login/oauth/authorize",
        access_token_url="https://github.com/login/oauth/access_token",
        api_base_url="https://api.github.com/",
        client_kwargs={**common, "scope": "read:user",
                       "token_endpoint_auth_method": "client_secret_post"},
    )

    def failed() -> Response:
        session.clear()
        return make_response("Sign-in failed. Start again from the home page.", 400)

    @app.after_request
    def private_response(response: Response) -> Response:
        response.headers["Cache-Control"] = "no-store"
        response.headers["Referrer-Policy"] = "no-referrer"
        return response

    @app.get("/")
    def home() -> Response:
        return make_response(
            '<a href="/login/google">Login with Google</a><br>'
            '<a href="/login/github">Login with GitHub</a>'
        )

    @app.get("/login/<provider>")
    def login(provider: str) -> Response:
        if provider not in {"google", "github"}:
            abort(404)
        # This lab supports one outstanding attempt per browser session.
        session.clear()
        session["attempt"] = {"provider": provider, "started": time.time()}
        client = oauth.create_client(provider)
        try:
            return make_response(client.authorize_redirect(f"{base}/auth/{provider}"))
        except (OAuthError, RequestException, ValueError):
            return failed()

    @app.get("/auth/<provider>")
    def callback(provider: str) -> Response:
        if provider not in {"google", "github"}:
            abort(404)
        attempt = session.pop("attempt", None)
        if not attempt or attempt["provider"] != provider:
            return failed()
        if not 0 <= time.time() - attempt["started"] <= 600:
            return failed()
        client = oauth.create_client(provider)
        try:
            token = client.authorize_access_token(leeway=30)
            if provider == "google":
                # Authlib validates the ID token before adding userinfo.
                claims = token["userinfo"]
                namespace, subject = claims["iss"], claims["sub"]
                if namespace != "https://accounts.google.com":
                    return failed()
                if not isinstance(subject, str) or not subject:
                    return failed()
            else:
                response = client.get(
                    "user", token=token,
                    headers={"Accept": "application/vnd.github+json"},
                )
                response.raise_for_status()
                provider_id = response.json()["id"]
                if type(provider_id) is not int or provider_id <= 0:
                    return failed()
                namespace, subject = "github.com", str(provider_id)
        except (OAuthError, JoseError, RequestException, KeyError, TypeError, ValueError):
            return failed()
        user_id = local_user(app.config["DATABASE"], namespace, subject)
        # Keep provider tokens out of Flask's readable signed cookie.
        session.clear()
        session.permanent = True
        session["user_id"] = user_id
        return make_response(redirect("/me"))

    @app.get("/me")
    def me() -> Response:
        if "user_id" not in session:
            return make_response(jsonify(error="sign-in required"), 401)
        return jsonify(user_id=session["user_id"])

    return app


if __name__ == "__main__":
    create_app().run(host="127.0.0.1", port=5000, debug=False)
