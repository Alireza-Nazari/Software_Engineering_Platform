"""HTTP wrapper for the teaching LoginGuard; needs `pip install fastapi httpx`.

Not a production authenticator: the verifier double always rejects, and the
source address is taken from the connection, not from forwarded headers.
Credentials travel in a JSON body, never in the URL query string.
"""

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient
from pydantic import BaseModel

from login_guard import LoginGuard

app = FastAPI()
guard = LoginGuard({"mira": "real-record"})
clock = [0]  # fake seconds so the demo needs no sleeping


class LoginBody(BaseModel):
    identifier: str
    password: str


@app.post("/login")
def login(request: Request, body: LoginBody) -> JSONResponse:
    source = request.client.host if request.client else "unknown"
    # The closure carries the submitted password to the verifier. This double
    # ignores it and rejects; a real adapter would call the password library.
    reply = guard.attempt(body.identifier, source, clock[0], lambda record: False)
    headers = {"Retry-After": str(reply.retry_after)} if reply.status == 429 else {}
    return JSONResponse({"error": reply.message}, status_code=reply.status, headers=headers)


if __name__ == "__main__":
    client = TestClient(app)
    for identifier in ("mira", "nobody", "nobody", "nobody"):
        r = client.post("/login", json={"identifier": identifier, "password": "hunter2"})
        print(r.status_code, r.headers.get("retry-after"), r.json())
