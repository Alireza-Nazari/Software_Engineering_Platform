from fastapi.testclient import TestClient
from test_isolation import create_app, current_owner

app = create_app()


def fake_owner() -> str:
    return "sam"


# Deliberately violate the key type to observe the runtime mistake.
app.dependency_overrides["current_owner"] = fake_owner  # type: ignore[index]
try:
    with TestClient(app) as client:
        response = client.post("/notes", json={"title": "Read"})
        assert response.status_code == 401
        print("string key:", response.status_code)
        app.dependency_overrides.clear()
        app.dependency_overrides[current_owner] = fake_owner
        response = client.post("/notes", json={"title": "Read"})
        assert response.status_code == 201
        assert response.json()["owner"] == "sam"
        print("function key:", response.status_code, response.json()["owner"])
finally:
    app.dependency_overrides.clear()
