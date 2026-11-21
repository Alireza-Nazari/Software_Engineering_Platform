from fastapi.testclient import TestClient
from test_isolation import create_app, current_owner


def fake_owner() -> str:
    return "sam"


for use_finally in (False, True):
    app = create_app()
    previous = app.dependency_overrides.copy()
    try:
        app.dependency_overrides[current_owner] = fake_owner
        try:
            with TestClient(app) as client:
                response = client.post("/notes", json={"title": "Read"})
                assert response.status_code == 200, "Expected failure: creation is 201"
        finally:
            if use_finally:
                app.dependency_overrides.clear()
                app.dependency_overrides.update(previous)
        # A failed assertion skips cleanup placed only here.
        app.dependency_overrides.clear()
    except AssertionError:
        pass  # Catch the deliberate failure so we can inspect the aftermath.

    leaked = current_owner in app.dependency_overrides
    assert leaked == (not use_finally)
    print(f"finally={use_finally}: override remains={leaked}")
    with TestClient(app) as client:
        later = client.post("/notes", json={"title": "Later"})
    assert later.status_code == (201 if leaked else 401)
    print("next request:", later.status_code)
    app.dependency_overrides.clear()  # Leave the demonstration clean too.
