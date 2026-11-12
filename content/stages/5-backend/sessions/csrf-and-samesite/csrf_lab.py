import re
import secrets
from dataclasses import dataclass

@dataclass
class Session:
    user: str
    csrf: str

class AddressService:
    def __init__(self) -> None:
        self.sessions: dict[str, Session] = {}
        self.addresses = {"maya": "Home", "leo": "Cabin"}

    def open_session(self, user: str) -> tuple[str, str]:
        if user not in self.addresses:
            raise ValueError("Unknown user")
        sid = secrets.token_hex(32)
        token = secrets.token_hex(32)
        self.sessions[sid] = Session(user, token)
        return sid, token

    def change_address(
        self, method: str, sid: str, supplied: str | None, address: str
    ) -> int:
        if method != "POST":
            return 405
        session = self.sessions.get(sid)
        if session is None:
            return 401
        if supplied is None or re.fullmatch(r"[0-9a-f]{64}", supplied) is None:
            return 403
        if not secrets.compare_digest(session.csrf, supplied):
            return 403
        if not address.strip() or len(address) > 200:
            return 400
        # The account comes from the session, never from a submitted user ID.
        self.addresses[session.user] = address
        return 200

def main() -> None:
    app = AddressService()
    sid, token = app.open_session("maya")
    other_token = "f" * 64 if token != "f" * 64 else "e" * 64
    app.sessions["fixture-session"] = Session("leo", other_token)
    cases: list[tuple[str, str, str, str | None, str]] = [
        ("missing", "POST", sid, None, "Unwanted"),
        ("malformed", "POST", sid, "bad", "Unwanted"),
        ("wrong session", "POST", "fixture-session", token, "Unwanted"),
        ("wrong value", "POST", sid, other_token, "Unwanted"),
        ("GET attempt", "GET", sid, token, "Unwanted"),
        ("valid", "POST", sid, token, "Office"),
    ]
    for label, method, cookie, submitted, address in cases:
        status = app.change_address(method, cookie, submitted, address)
        print(label, status, app.addresses["maya"], app.addresses["leo"])
    del app.sessions[sid]
    print("after logout", app.change_address("POST", sid, token, "Unwanted"))

if __name__ == "__main__":
    main()
