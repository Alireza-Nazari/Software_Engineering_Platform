from fastapi.testclient import TestClient
from test_isolation import create_app, current_owner

shared_app = create_app()


def fake_owner() -> str:
    return "sam"


for label, apps in [
    ("shared app", (shared_app, shared_app)),
    ("fresh apps", (create_app(), create_app())),
]:
    ids: list[int] = []
    for app in apps:
        app.dependency_overrides[current_owner] = fake_owner
        try:
            with TestClient(app) as client:
                response = client.post("/notes", json={"title": "Read"})
                assert response.status_code == 201
                ids.append(response.json()["id"])
        finally:
            app.dependency_overrides.clear()
    assert ids == ([1, 2] if label == "shared app" else [1, 1])
    print(label + ":", ids)
