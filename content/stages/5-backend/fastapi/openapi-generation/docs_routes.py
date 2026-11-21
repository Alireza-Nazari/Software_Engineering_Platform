from fastapi import FastAPI
from fastapi.testclient import TestClient

app = FastAPI()

with TestClient(app) as client:
    for path in ("/openapi.json", "/docs", "/redoc"):
        response = client.get(path)
        media_type = response.headers["content-type"].split(";")[0]
        print(path, response.status_code, media_type)
