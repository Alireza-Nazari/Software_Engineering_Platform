from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

app = FastAPI()


@app.get("/wrong/{book_id}")
async def returns_error_data(book_id: int) -> dict[str, str]:
    # Deliberate bug: a returned value is data, so no handler runs.
    return {"error": "Book not found"}


@app.get("/right/{book_id}")
async def raises_error(book_id: int) -> dict[str, str]:
    raise HTTPException(status_code=404, detail="Book not found")


if __name__ == "__main__":
    with TestClient(app) as client:
        for path in ("/wrong/9", "/right/9"):
            response = client.get(path)
            print(path, response.status_code, response.json())
