from fastapi.testclient import TestClient

from password_app import create_app


class Clock:
    value = 1000.0

    def __call__(self) -> float:
        return self.value


clock = Clock()
form = {"grant_type": "password", "username": "ada", "password": "classroom-only"}

with TestClient(create_app(clock)) as client:
    for label, header, challenge in (
        ("missing", {}, "Bearer"),
        ("wrong scheme", {"Authorization": "Basic invented"}, "Bearer"),
        ("empty bearer", {"Authorization": "Bearer "}, 'Bearer error="invalid_token"'),
        ("unknown bearer", {"Authorization": "Bearer invented"}, 'Bearer error="invalid_token"'),
    ):
        response = client.get("/me", headers=header)
        assert response.status_code == 401
        assert response.headers["www-authenticate"] == challenge
        print(label + ":", response.status_code, response.headers["www-authenticate"])
    json_login = client.post("/token", json=form)
    assert json_login.status_code == 422
    print("JSON login:", json_login.status_code)
    no_grant = {key: value for key, value in form.items() if key != "grant_type"}
    missing_grant = client.post("/token", data=no_grant)
    assert missing_grant.status_code == 422
    print("missing grant:", missing_grant.status_code)
    invalid_grant = {**form, "grant_type": "client_credentials"}
    wrong_grant = client.post("/token", data=invalid_grant)
    assert wrong_grant.status_code == 422
    print("wrong grant:", wrong_grant.status_code)
    unknown = client.post("/token", data={**form, "username": "unknown"})
    assert unknown.status_code == 400 and unknown.json() == {"error": "invalid_grant"}
    print("unknown user:", unknown.status_code, unknown.json())
    wrong = client.post("/token", data={**form, "password": "wrong"})
    assert wrong.status_code == 400 and wrong.json() == unknown.json()
    print("wrong password:", wrong.status_code, wrong.json())
    excessive = client.post("/token", data={**form, "scope": "profile:read admin"})
    assert excessive.status_code == 400 and excessive.json() == {"error": "invalid_scope"}
    print("ungranted scope:", excessive.status_code, excessive.json())
    login = client.post("/token", data=form)
    assert login.status_code == 200 and login.json()["token_type"] == "bearer"
    assert login.json()["scope"] == "profile:read" and login.json()["expires_in"] == 60
    assert login.headers["cache-control"] == "no-store" and login.headers["pragma"] == "no-cache"
    print("login:", login.status_code, login.json()["token_type"])
    print("grant:", login.json()["scope"], login.json()["expires_in"])
    print("cache:", login.headers["cache-control"], login.headers["pragma"])
    auth = {"Authorization": "Bearer " + login.json()["access_token"]}
    profile = client.get("/me", headers=auth)
    assert profile.status_code == 200 and profile.json() == {"username": "ada"}
    print("profile:", profile.json())
    denied = client.get("/admin", headers=auth)
    assert denied.status_code == 403
    assert denied.headers["www-authenticate"] == 'Bearer error="insufficient_scope"'
    print("admin:", denied.status_code, denied.headers["www-authenticate"])
    second_login = client.post("/token", data=form)
    assert second_login.status_code == 200
    assert second_login.json()["access_token"] != login.json()["access_token"]
    other_auth = {"Authorization": "Bearer " + second_login.json()["access_token"]}
    logout = client.post("/logout", headers=auth)
    assert logout.status_code == 204 and logout.content == b""
    print("logout:", logout.status_code, "body bytes:", len(logout.content))
    revoked = client.get("/me", headers=auth)
    assert revoked.status_code == 401
    assert revoked.headers["www-authenticate"] == 'Bearer error="invalid_token"'
    print("revoked:", revoked.status_code)
    other = client.get("/me", headers=other_auth)
    print("other token:", other.status_code)
    assert other.status_code == 200
    auth = other_auth
    clock.value = 1059.0
    before_deadline = client.get("/me", headers=auth)
    assert before_deadline.status_code == 200
    print("before deadline:", before_deadline.status_code)
    clock.value = 1060.0
    expired = client.get("/me", headers=auth)
    assert expired.status_code == 401
    assert expired.headers["www-authenticate"] == 'Bearer error="invalid_token"'
    print("expired:", expired.status_code, expired.headers["www-authenticate"])
