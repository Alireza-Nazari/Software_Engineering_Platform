from typing import Annotated

import pytest
from fastapi import Depends, FastAPI, HTTPException
from fastapi.security import OAuth2PasswordBearer
from fastapi.testclient import TestClient

app = FastAPI()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")
users_by_token = {"good-token": "sam"}


def current_user(token: Annotated[str, Depends(oauth2_scheme)]) -> str:
    user = users_by_token.get(token)
    if user is None:
        raise HTTPException(
            status_code=401, detail="Invalid token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


@app.get("/me")
def me(user: Annotated[str, Depends(current_user)]) -> dict[str, str]:
    return {"user": user}


def test_good_token() -> None:
    with TestClient(app) as client:
        response = client.get("/me", headers={"Authorization": "Bearer good-token"})
    assert response.status_code == 200
    assert response.json() == {"user": "sam"}
    print("valid token:", response.status_code, response.json())


@pytest.mark.parametrize("token", ["bad-token", None])
def test_rejected_token(token: str | None) -> None:
    headers = {} if token is None else {"Authorization": f"Bearer {token}"}
    with TestClient(app) as client:
        response = client.get("/me", headers=headers)
    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    detail = "Not authenticated" if token is None else "Invalid token"
    assert response.json() == {"detail": detail}
    label = "missing header" if token is None else "rejected token"
    print(label + ":", response.status_code, response.headers["www-authenticate"])
