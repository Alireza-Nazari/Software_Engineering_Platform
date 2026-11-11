"""Run the response-model lesson's tests against a local exercise attempt.

Usage:
    python check_exercises.py nested-public-events events_exercise.py
    python check_exercises.py repair-custom-response profile_exercise.py

Requires the FastAPI and HTTPX versions listed in the lesson. No pytest or YAML
package is needed. Run only Python attempts you trust, as this executes the file.
"""
from __future__ import annotations

import argparse
from pathlib import Path
import runpy

TESTS: dict[str, str] = {
    "nested-public-events": r'''
from copy import deepcopy
from fastapi.exceptions import ResponseValidationError
from fastapi.testclient import TestClient

def test_body_and_source() -> None:
    before = deepcopy(RECORDS)
    with TestClient(app) as client:
        response = client.get("/events")
    assert response.status_code == 200
    assert response.json() == [{
        "id": 9, "title": "Study group", "host": {"name": "Mina"}
    }]
    assert RECORDS == before

def test_future_internal_fields() -> None:
    RECORDS[0]["internal_tag"] = "staff-only"
    try:
        with TestClient(app) as client:
            body = client.get("/events").json()
        assert set(body[0]) == {"id", "title", "host"}
        assert set(body[0]["host"]) == {"name"}
    finally:
        RECORDS[0].pop("internal_tag", None)

def test_missing_title_fails() -> None:
    original = RECORDS[0].pop("title")
    try:
        with TestClient(app) as client:
            try:
                client.get("/events")
            except ResponseValidationError as error:
                assert any(item["loc"] == ("response", 0, "title") for item in error.errors())
            else:
                raise AssertionError("Missing title must fail response validation")
    finally:
        RECORDS[0]["title"] = original

def test_public_schema() -> None:
    with TestClient(app) as client:
        document = client.get("/openapi.json").json()
    schema = document["paths"]["/events"]["get"]["responses"]["200"]["content"]["application/json"]["schema"]
    assert schema["type"] == "array"
    schemas = document["components"]["schemas"]
    event = schemas[schema["items"]["$ref"].rsplit("/", 1)[1]]
    assert set(event["properties"]) == {"id", "title", "host"}
    assert set(event["required"]) == {"id", "title", "host"}
    host = schemas[event["properties"]["host"]["$ref"].rsplit("/", 1)[1]]
    assert set(host["properties"]) == {"name"}
''',
    "repair-custom-response": r'''
from fastapi.exceptions import ResponseValidationError
from fastapi.testclient import TestClient

def test_filtered_body_and_header() -> None:
    before = dict(RECORD)
    with TestClient(app) as client:
        response = client.get("/profile")
    assert response.status_code == 200
    assert response.json() == {"id": 7, "name": "Mina"}
    assert response.headers["X-Profile-Version"] == "1"
    assert RECORD == before

def test_missing_name_fails() -> None:
    original = RECORD.pop("name")
    try:
        with TestClient(app) as client:
            try:
                client.get("/profile")
            except ResponseValidationError as error:
                assert error.errors()[0]["loc"] == ("response", "name")
            else:
                raise AssertionError("A finished response still bypasses validation")
    finally:
        RECORD["name"] = original
''',
}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("exercise", choices=TESTS)
    parser.add_argument("attempt", type=Path)
    args = parser.parse_args()
    namespace = runpy.run_path(str(args.attempt))
    exec(compile(TESTS[args.exercise], "exercise_tests.py", "exec"), namespace)
    failures = 0
    for name, test in list(namespace.items()):
        if name.startswith("test_") and callable(test):
            try:
                test()
            except Exception as error:
                failures += 1
                print(f"FAIL {name}: {type(error).__name__}: {error}")
            else:
                print(f"PASS {name}")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
