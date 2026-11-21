from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

app = FastAPI()


@app.get("/books/9")
async def missing_book() -> dict[str, str]:
    raise HTTPException(status_code=404, detail="Book not found")


with TestClient(app) as client:
    response = client.get("/books/9")
    print(response.status_code, response.json())
