from dataclasses import dataclass
from hashlib import sha256
from secrets import compare_digest
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException
from fastapi.security import APIKeyHeader
from fastapi.testclient import TestClient

app = FastAPI()
key_header = APIKeyHeader(name="X-API-Key", auto_error=False)
# Public test fixture, not a deployable secret. Real keys must be random.
EXPECTED_DIGEST = sha256(b"classroom-service-key").digest()
REPORT_IDS: set[int] = {7}


@dataclass(frozen=True)
class Service:
    name: str
    permissions: frozenset[str]


def current_service(key: Annotated[str | None, Depends(key_header)]) -> Service:
    if not key or not compare_digest(sha256(key.encode()).digest(), EXPECTED_DIGEST):
        raise HTTPException(
            status_code=401, detail="Invalid credentials",
            headers={"WWW-Authenticate": "APIKey"},
        )
    return Service("report-worker", frozenset({"reports:read"}))


def report_reader(service: Annotated[Service, Depends(current_service)]) -> Service:
    if "reports:read" not in service.permissions:
        raise HTTPException(status_code=403, detail="Insufficient permission")
    return service


def report_writer(service: Annotated[Service, Depends(current_service)]) -> Service:
    if "reports:write" not in service.permissions:
        raise HTTPException(status_code=403, detail="Insufficient permission")
    return service


@app.get("/reports")
def reports(service: Annotated[Service, Depends(report_reader)]) -> dict[str, str]:
    return {"service": service.name}


@app.delete("/reports/{report_id}", status_code=204)
def delete_report(
    report_id: int, service: Annotated[Service, Depends(report_writer)],
) -> None:
    REPORT_IDS.discard(report_id)


if __name__ == "__main__":
    with TestClient(app) as client:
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
            print(label + ":", response.status_code, response.json())
        denied = client.delete(
            "/reports/7", headers={"X-API-Key": "classroom-service-key"}
        )
        print("delete:", denied.status_code, denied.json())
        print("report remains:", 7 in REPORT_IDS)
        assert denied.status_code == 403 and 7 in REPORT_IDS
        print("scheme:", app.openapi()["components"]["securitySchemes"]["APIKeyHeader"])
