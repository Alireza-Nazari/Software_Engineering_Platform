from collections.abc import Iterator
from typing import Annotated

import pytest
from fastapi import Depends, FastAPI, HTTPException
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field


def current_owner() -> str:
    # This teaching app denies access unless a test supplies an owner.
    raise HTTPException(status_code=401, detail="Sign in required")


class NoteIn(BaseModel):
    title: str = Field(min_length=1)


def create_app() -> FastAPI:
    app = FastAPI()
    notes: list[dict[str, str | int]] = []

    @app.post("/notes", status_code=201)
    def create_note(
        note: NoteIn, owner: Annotated[str, Depends(current_owner)]
    ) -> dict[str, str | int]:
        saved: dict[str, str | int] = {
            "id": len(notes) + 1, "title": note.title, "owner": owner
        }
        notes.append(saved)
        return saved

    return app


@pytest.fixture
def client() -> Iterator[TestClient]:
    app = create_app()

    def test_owner() -> str:
        return "learner"

    app.dependency_overrides[current_owner] = test_owner
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
    assert app.dependency_overrides == {}


@pytest.mark.parametrize("title", ["First", "Second"])
def test_fresh_notes(client: TestClient, title: str) -> None:
    response = client.post("/notes", json={"title": title})
    assert response.status_code == 201
    assert response.json() == {"id": 1, "title": title, "owner": "learner"}
    print("created:", response.json())


def test_without_override() -> None:
    with TestClient(create_app()) as test_client:
        response = test_client.post("/notes", json={"title": "Private"})
    assert response.status_code == 401
    assert response.json() == {"detail": "Sign in required"}
    print("anonymous:", response.status_code)
