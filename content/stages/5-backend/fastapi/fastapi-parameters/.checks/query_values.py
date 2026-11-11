from typing import Annotated

from fastapi import FastAPI, Query
from fastapi.testclient import TestClient

app = FastAPI()


@app.get("/rooms")
def list_rooms(
    page_size: Annotated[int, Query(alias="page-size", ge=1, le=50)] = 10,
    q: Annotated[str | None, Query(min_length=1, max_length=30)] = None,
    tags: Annotated[list[str] | None, Query()] = None,
) -> dict[str, object]:
    return {"page_size": page_size, "q": q, "tags": tags}


with TestClient(app) as client:
    print(client.get("/rooms").json())
    print(client.get("/rooms?page-size=2&tags=quiet&tags=window&q=sea").json())
    bad = client.get("/rooms?page-size=0")
    error = bad.json()["detail"][0]
    print(bad.status_code, error["loc"], error["type"])
