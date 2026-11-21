from fastapi import FastAPI

app = FastAPI(title="Catalog API", version="1.2.0")

@app.get("/ping", operation_id="ping")
def ping() -> dict[str, str]:
    return {"message": "pong"}

schema = app.openapi()
print(schema["info"])
print(sorted(schema["paths"]))
