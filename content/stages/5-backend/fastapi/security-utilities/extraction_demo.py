from typing import Annotated

from fastapi import Depends, FastAPI
from fastapi.security import (
    HTTPAuthorizationCredentials,
    HTTPBearer,
    OAuth2PasswordBearer,
)
from fastapi.testclient import TestClient

app = FastAPI()
bearer = OAuth2PasswordBearer(tokenUrl="token")
http_bearer = HTTPBearer()


@app.get("/inspect")
def inspect_token(token: Annotated[str, Depends(bearer)]) -> dict[str, bool]:
    # Teaching probe: extraction alone is deliberately NOT authentication.
    return {"received": bool(token), "validated": False}


@app.get("/inspect-http")
def inspect_http(
    auth: Annotated[HTTPAuthorizationCredentials, Depends(http_bearer)],
) -> dict[str, str | bool]:
    return {"scheme": auth.scheme, "received": bool(auth.credentials), "validated": False}


if __name__ == "__main__":
    with TestClient(app) as client:
        absent = client.get("/inspect")
        invented = client.get(
            "/inspect", headers={"Authorization": "Bearer invented"}
        )
        print("missing:", absent.status_code, absent.headers["www-authenticate"])
        print("invented:", invented.status_code, invented.json())
        alternate = client.get(
            "/inspect-http", headers={"Authorization": "Bearer invented"}
        )
        print("HTTPBearer:", alternate.status_code, alternate.json())
        print("token route:", client.post("/token").status_code)
