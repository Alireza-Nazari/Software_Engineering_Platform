from dataclasses import dataclass
from hashlib import sha256
from secrets import compare_digest
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException
from fastapi.security import APIKeyHeader
from fastapi.testclient import TestClient

app = FastAPI()
key_header = APIKeyHeader(name="X-API-Key", auto_error=False)
# Same public fixture as api_keys_demo.py; never deploy this key.
EXPECTED_DIGEST = sha256(b"classroom-service-key").digest()


@dataclass(frozen=True)
class Service:
    name: str


def buggy_service(key: Annotated[str | None, Depends(key_header)]) -> Service:
    if key is None:
        return Service("report-worker")  # BUG: anonymous input becomes trusted.
    return fixed_service(key)


def fixed_service(key: Annotated[str | None, Depends(key_header)]) -> Service:
    if not key or not compare_digest(sha256(key.encode()).digest(), EXPECTED_DIGEST):
        raise HTTPException(
            status_code=401, detail="Invalid credentials",
            headers={"WWW-Authenticate": "APIKey"},
        )
    return Service("report-worker")


@app.get("/reports")
def reports(service: Annotated[Service, Depends(buggy_service)]) -> dict[str, str]:
    return {"service": service.name}


if __name__ == "__main__":
    with TestClient(app) as client:
        buggy = client.get("/reports")
        assert buggy.status_code == 200
        assert buggy.json() == {"service": "report-worker"}
        print("buggy missing:", buggy.status_code, buggy.json())

        # Replace only the dependency; repeat requests against the same route.
        app.dependency_overrides[buggy_service] = fixed_service
        for label, headers, expected_status in (
            ("missing", {}, 401),
            ("empty", {"X-API-Key": ""}, 401),
            ("wrong", {"X-API-Key": "wrong"}, 401),
            ("valid", {"X-API-Key": "classroom-service-key"}, 200),
        ):
            response = client.get("/reports", headers=headers)
            assert response.status_code == expected_status
            if expected_status == 401:
                assert response.headers["www-authenticate"] == "APIKey"
                assert response.json() == {"detail": "Invalid credentials"}
            else:
                assert response.json() == {"service": "report-worker"}
            print("fixed " + label + ":", response.status_code, response.json())
