from fastapi import FastAPI
from fastapi.testclient import TestClient

app = FastAPI(debug=False)


@app.get("/broken")
def broken() -> dict[str, str]:
    raise RuntimeError("storage unavailable")


with TestClient(app) as client:
    try:
        client.get("/broken")
    except RuntimeError as error:
        print("raised:", error)

with TestClient(app, raise_server_exceptions=False) as client:
    response = client.get("/broken")
    assert response.status_code == 500
    assert response.text == "Internal Server Error"
    print("response:", response.status_code, response.text)
