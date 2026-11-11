from typing import Annotated

from fastapi import Depends, FastAPI, Query
from fastapi.testclient import TestClient

app = FastAPI()


def get_limit(limit: Annotated[int, Query(ge=1, le=5)] = 2) -> int:
    return limit


@app.get("/broken")
def broken() -> dict[str, int]:
    return {"limit": get_limit()}  # BUG: no request value reaches this call.


@app.get("/fixed")
def fixed(limit: Annotated[int, Depends(get_limit)]) -> dict[str, int]:
    return {"limit": limit}


if __name__ == "__main__":
    with TestClient(app) as client:
        print("broken:", client.get("/broken?limit=4").json())
        print("fixed:", client.get("/fixed?limit=4").json())
        print("direct:", fixed(limit=4))
        try:
            fixed()  # type: ignore[call-arg]
        except TypeError:
            print("missing argument: Python did not inject")
