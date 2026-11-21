from fastapi import FastAPI
from fastapi.testclient import TestClient

app = FastAPI()


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


with TestClient(app) as client:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
    assert response.headers["content-type"] == "application/json"
    print(response.status_code, response.json())
    print(response.headers["content-type"])

    # Inspect the first response instead of following its redirect.
    redirect = client.get("/health/", follow_redirects=False)
    assert redirect.status_code == 307
    assert redirect.headers["location"] == "http://testserver/health"
    print("redirect:", redirect.status_code, redirect.headers["location"])
