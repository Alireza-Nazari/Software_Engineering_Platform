from fastapi import FastAPI
from fastapi.testclient import TestClient

app = FastAPI()
app.openapi()  # Deliberate bug: generate before registration finishes.

@app.get("/ping")
def ping() -> dict[str, str]:
    return {"message": "pong"}

with TestClient(app) as client:
    print(client.get("/ping").status_code)
print("/ping" in app.openapi()["paths"])
app.openapi_schema = None
print("/ping" in app.openapi()["paths"])
