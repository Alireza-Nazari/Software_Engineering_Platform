from fastapi import FastAPI
from fastapi.testclient import TestClient

app = FastAPI()

@app.get("/menu")
def menu() -> dict[str, str]:
    return {"special": "soup"}

with TestClient(app) as client:
    response = client.get("/menu")
    print(response.status_code, response.json())
