from collections.abc import Callable
from dataclasses import dataclass
from hashlib import scrypt, sha256
from secrets import compare_digest, token_urlsafe
from time import time
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Security
from fastapi.responses import JSONResponse
from fastapi.security import (
    OAuth2PasswordBearer,
    OAuth2PasswordRequestFormStrict,
    SecurityScopes,
)

# Public classroom fixture; never deploy this account or reuse its salt.
DEMO_SALT = b"lesson-salt-0001"
DEMO_HASH = bytes.fromhex(
    "914bffb025ce3b6a54967a1f006cf22d984e1f47e7c0ee67dbf2878b1540de2a0fb0"
    "09fc67d6f9de4f65f28cb043b90cd04ddf6647a50b527d22af7058e8f3d9"
)


@dataclass(frozen=True)
class Ticket:
    subject: str
    expires_at: float
    scopes: frozenset[str]


def digest(value: str) -> str:
    return sha256(value.encode()).hexdigest()


def create_app(now: Callable[[], float] = time) -> FastAPI:
    app = FastAPI()
    tickets: dict[str, Ticket] = {}
    bearer = OAuth2PasswordBearer(
        tokenUrl="token",
        scopes={"profile:read": "Read your own profile", "admin": "Administer users"},
    )

    def current_ticket(
        required: SecurityScopes, token: Annotated[str, Depends(bearer)]
    ) -> Ticket:
        ticket = tickets.get(digest(token))
        if ticket is None or now() >= ticket.expires_at:
            raise HTTPException(
                status_code=401,
                detail="Invalid credentials",
                headers={"WWW-Authenticate": 'Bearer error="invalid_token"'},
            )
        if not set(required.scopes) <= ticket.scopes:
            raise HTTPException(
                status_code=403, detail="Insufficient permission",
                headers={"WWW-Authenticate": 'Bearer error="insufficient_scope"'},
            )
        return ticket

    @app.post("/token")
    def issue_token(
        form: Annotated[OAuth2PasswordRequestFormStrict, Depends()],
    ) -> JSONResponse:
        # Do the same password work for unknown and known usernames.
        candidate = scrypt(
            form.password.encode(), salt=DEMO_SALT, n=2**14, r=8, p=1
        )
        password_ok = compare_digest(candidate, DEMO_HASH)
        headers = {"Cache-Control": "no-store", "Pragma": "no-cache"}
        if not password_ok or form.username != "ada":
            return JSONResponse(
                {"error": "invalid_grant"}, status_code=400, headers=headers
            )
        scopes = frozenset(form.scopes) or frozenset({"profile:read"})
        if not scopes <= {"profile:read"}:
            return JSONResponse(
                {"error": "invalid_scope"}, status_code=400, headers=headers
            )
        token = token_urlsafe(32)
        tickets[digest(token)] = Ticket("ada", now() + 60, scopes)
        return JSONResponse(
            {"access_token": token, "token_type": "bearer",
             "expires_in": 60, "scope": " ".join(sorted(scopes))},
            headers=headers,
        )

    @app.get("/me")
    def profile(
        ticket: Annotated[Ticket, Security(current_ticket, scopes=["profile:read"])],
    ) -> dict[str, str]:
        return {"username": ticket.subject}

    @app.get("/admin")
    def admin(
        ticket: Annotated[Ticket, Security(current_ticket, scopes=["admin"])],
    ) -> dict[str, bool]:
        return {"allowed": True}

    @app.post("/logout", status_code=204)
    def logout(
        ticket: Annotated[Ticket, Depends(current_ticket)],
        token: Annotated[str, Depends(bearer)],
    ) -> None:
        tickets.pop(digest(token), None)

    return app
