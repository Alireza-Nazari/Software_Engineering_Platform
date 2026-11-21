from fastapi import FastAPI
from fastapi.testclient import TestClient

app = FastAPI()
calls: list[str] = []

@app.get("/legacy", deprecated=True, operation_id="legacy",
         responses={404: {"description": "Missing"}})
def legacy() -> str:
    calls.append("legacy")
    return "available"

schema = app.openapi()
print("Calls after generation:", calls)
print("Same cached dictionary:", app.openapi() is schema)
operation = schema["paths"]["/legacy"]["get"]
print("Marked deprecated:", operation["deprecated"])
print("Documented statuses:", sorted(operation["responses"]))
with TestClient(app) as client:
    print("Actual response:", client.get("/legacy").status_code)
print("Calls after request:", calls)
