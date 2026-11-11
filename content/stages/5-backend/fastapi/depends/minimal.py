from typing import Annotated

from fastapi import Depends, FastAPI, Query
from fastapi.testclient import TestClient

app = FastAPI()


def get_limit(limit: Annotated[int, Query(ge=1, le=5)] = 2) -> int:
    return limit


@app.get("/items")
def read_items(size: Annotated[int, Depends(get_limit)]) -> list[str]:
    return ["pen", "book", "lamp", "bag", "ruler"][:size]


if __name__ == "__main__":
    with TestClient(app) as client:
        for url in ("/items", "/items?limit=3", "/items?limit=0"):
            response = client.get(url)
            print(response.status_code)
            if response.status_code == 200:
                print(response.json())
            else:
                print(response.json()["detail"][0]["loc"])
