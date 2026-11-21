"""Run the response-model lesson's tests against a local exercise attempt.

Usage:
    python check_exercises.py nested-public-events events_exercise.py
    python check_exercises.py repair-custom-response profile_exercise.py

Requires the FastAPI and HTTPX2 versions listed in the lesson. No pytest or YAML
package is needed. Run only Python attempts you trust, as this executes the file.
"""
from __future__ import annotations

import argparse
from pathlib import Path
import runpy

TESTS: dict[str, str] = {
    'nested-public-events': r'''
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
    before = deepcopy(RECORDS)
    RECORDS[0]["internal_tag"] = "staff-only"
    host = RECORDS[0]["host"]
    assert isinstance(host, dict)
    host["moderation_note"] = "private"
    expected_source = deepcopy(RECORDS)
    try:
        with TestClient(app) as client:
            body = client.get("/events").json()
        assert set(body[0]) == {"id", "title", "host"}
        assert set(body[0]["host"]) == {"name"}
        assert RECORDS == expected_source, "Filtering must not change stored data"
    finally:
        RECORDS[:] = before


def test_multiple_events() -> None:
    before = deepcopy(RECORDS)
    RECORDS.append({
        "id": 10, "title": "Code review",
        "host": {"name": "Ravi", "internal_email": "ravi@example.test"},
        "staff_note": "private",
    })
    expected_source = deepcopy(RECORDS)
    try:
        with TestClient(app) as client:
            response = client.get("/events")
        assert response.status_code == 200
        assert response.json() == [
            {"id": 9, "title": "Study group", "host": {"name": "Mina"}},
            {"id": 10, "title": "Code review", "host": {"name": "Ravi"}},
        ]
        assert RECORDS == expected_source
    finally:
        RECORDS[:] = before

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

def test_empty_list() -> None:
    before = deepcopy(RECORDS)
    RECORDS.clear()
    try:
        with TestClient(app) as client:
            response = client.get("/events")
        assert response.status_code == 200
        assert response.json() == []
        assert RECORDS == []
    finally:
        RECORDS[:] = before

def test_invalid_later_event_fails() -> None:
    before = deepcopy(RECORDS)
    RECORDS.append({"id": 10, "host": {"name": "Ravi"}})
    try:
        with TestClient(app) as client:
            try:
                client.get("/events")
            except ResponseValidationError as error:
                assert any(item["loc"] == ("response", 1, "title") for item in error.errors())
            else:
                raise AssertionError("Every event must be validated, including later ones")
    finally:
        RECORDS[:] = before

def test_missing_host_name_fails() -> None:
    host = RECORDS[0]["host"]
    assert isinstance(host, dict)
    original = host.pop("name")
    try:
        with TestClient(app) as client:
            try:
                client.get("/events")
            except ResponseValidationError as error:
                assert any(item["loc"] == ("response", 0, "host", "name") for item in error.errors())
            else:
                raise AssertionError("The nested host name must be required")
    finally:
        host["name"] = original


def test_invalid_id_fails() -> None:
    original = RECORDS[0]["id"]
    RECORDS[0]["id"] = "nine"
    try:
        with TestClient(app) as client:
            try:
                client.get("/events")
            except ResponseValidationError as error:
                assert any(item["loc"] == ("response", 0, "id") for item in error.errors())
            else:
                raise AssertionError("The event id must be validated as an integer")
    finally:
        RECORDS[0]["id"] = original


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
    assert set(host["required"]) == {"name"}
    assert event["properties"]["id"]["type"] == "integer"
    assert event["properties"]["title"]["type"] == "string"
    assert host["properties"]["name"]["type"] == "string"

def test_invalid_string_fields_fail() -> None:
    before = deepcopy(RECORDS)
    for field, location in (
        ("title", ("response", 0, "title")),
        ("name", ("response", 0, "host", "name")),
    ):
        for invalid in (None, 42):
            target = RECORDS[0] if field == "title" else RECORDS[0]["host"]
            assert isinstance(target, dict)
            target[field] = invalid
            try:
                with TestClient(app) as client:
                    try:
                        client.get("/events")
                    except ResponseValidationError as error:
                        assert any(item["loc"] == location for item in error.errors())
                    else:
                        raise AssertionError(f"{field} must reject {invalid!r}")
            finally:
                RECORDS[:] = deepcopy(before)
''',
    'repair-custom-response': r'''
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


def test_changed_record_and_future_field() -> None:
    before = dict(RECORD)
    RECORD.update(id=8, name="Ravi", internal_tag="staff-only")
    expected_source = dict(RECORD)
    try:
        with TestClient(app) as client:
            response = client.get("/profile")
        assert response.status_code == 200
        assert response.json() == {"id": 8, "name": "Ravi"}
        assert response.headers["X-Profile-Version"] == "1"
        assert RECORD == expected_source
    finally:
        RECORD.clear()
        RECORD.update(before)


def test_invalid_id_fails() -> None:
    original = RECORD["id"]
    RECORD["id"] = "seven"
    try:
        with TestClient(app) as client:
            try:
                client.get("/profile")
            except ResponseValidationError as error:
                assert any(item["loc"] == ("response", "id") for item in error.errors())
            else:
                raise AssertionError("The profile id must be validated as an integer")
    finally:
        RECORD["id"] = original


def test_profile_schema() -> None:
    with TestClient(app) as client:
        document = client.get("/openapi.json").json()
    schema = document["paths"]["/profile"]["get"]["responses"]["200"]["content"]["application/json"]["schema"]
    profile = document["components"]["schemas"][schema["$ref"].rsplit("/", 1)[1]]
    assert set(profile["properties"]) == {"id", "name"}
    assert set(profile["required"]) == {"id", "name"}
    assert profile["properties"]["id"]["type"] == "integer"
    assert profile["properties"]["name"]["type"] == "string"

def test_invalid_name_fails() -> None:
    original = RECORD["name"]
    for invalid in (None, 42):
        RECORD["name"] = invalid
        try:
            with TestClient(app) as client:
                try:
                    client.get("/profile")
                except ResponseValidationError as error:
                    assert any(item["loc"] == ("response", "name") for item in error.errors())
                else:
                    raise AssertionError(f"name must reject {invalid!r}")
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
