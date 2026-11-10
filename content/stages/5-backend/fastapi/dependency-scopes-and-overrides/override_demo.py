from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

events: list[str] = []


def get_warehouse() -> str:
    events.append("warehouse")
    return "main"


def get_stock(
    warehouse: Annotated[str, Depends(get_warehouse)],
) -> Iterator[dict[str, int]]:
    events.append(f"open {warehouse}")
    try:
        yield {"pencils": 7}
    finally:
        events.append("close main")


def fake_stock() -> Iterator[dict[str, int]]:
    events.append("open fake")
    try:
        yield {"pencils": 99}
    finally:
        events.append("close fake")


def create_app() -> FastAPI:
    app = FastAPI()

    @app.get("/stock")
    def stock(items: Annotated[dict[str, int], Depends(get_stock)]) -> dict[str, int]:
        return items

    return app


if __name__ == "__main__":
    app = create_app()
    with TestClient(app) as client:
        saved = app.dependency_overrides.copy()
        try:
            app.dependency_overrides[get_stock] = fake_stock
            response = client.get("/stock")
            assert response.status_code == 200
            assert response.json() == {"pencils": 99}
            assert events == ["open fake", "close fake"]
            print("override:", response.json(), events)
        finally:
            app.dependency_overrides.clear()
            app.dependency_overrides.update(saved)

        events.clear()
        response = client.get("/stock")
        assert response.json() == {"pencils": 7}
        print("restored:", response.json(), events)

        # Intentional bug: an override left installed survives another request.
        app.dependency_overrides[get_stock] = fake_stock
        client.get("/stock")
        print("leaked:", client.get("/stock").json())
        app.dependency_overrides.clear()
