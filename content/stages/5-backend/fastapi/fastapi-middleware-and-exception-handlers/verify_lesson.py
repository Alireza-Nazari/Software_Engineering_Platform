"""Reproduce this lesson's outputs, exercise checks, and boundary assertions.

Run .venv/bin/python verify_lesson.py after installing the laboratory packages
and PyYAML. This is review tooling, not an additional learner exercise.
"""

import asyncio
from collections.abc import AsyncIterator
from contextvars import ContextVar
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory
from typing import Any, cast

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import ResponseValidationError
from fastapi.responses import StreamingResponse
from fastapi.testclient import TestClient
from httpx import ASGITransport, AsyncClient
from starlette.middleware.base import RequestResponseEndpoint
from starlette.types import Message, Scope
import yaml

ROOT = Path(__file__).resolve().parent


def run_code(code: str) -> str:
    result = subprocess.run(
        [sys.executable, "-c", code], cwd=ROOT, capture_output=True,
        text=True, timeout=20, check=True,
    )
    return result.stdout


def verify_outputs() -> None:
    lesson = (ROOT / "index.mdx").read_text()
    blocks = re.findall(
        r'```python title="([^"]+)"\n(.*?)```\s*```text title="[^"]+"\n(.*?)```',
        lesson, re.S,
    )
    assert len(blocks) == 8
    for filename, code, expected in blocks:
        assert (ROOT / filename).read_text().strip() == code.strip(), filename
        assert run_code(code) == expected, filename
        result = subprocess.run(
            [sys.executable, str(ROOT / filename)], cwd=ROOT,
            capture_output=True, text=True, timeout=20, check=True,
        )
        assert result.stdout == expected, filename
    print(f"Examples: {len(blocks)} source pairs and outputs match")

    exercises: list[dict[str, Any]] = yaml.safe_load(
        (ROOT / "exercises.yaml").read_text()
    )["exercises"]
    for exercise in exercises:
        if "tests" in exercise:
            with TemporaryDirectory(dir=ROOT, prefix=".verify-") as directory:
                answer = Path(directory) / "answer.py"
                for key in ("solution", "starter"):
                    answer.write_text(exercise[key])
                    result = subprocess.run(
                        [sys.executable, str(ROOT / "check_exercise.py"), exercise["id"], str(answer)],
                        cwd=ROOT, capture_output=True, text=True, timeout=20,
                    )
                    assert (result.returncode == 0) == (key == "solution"), result.stdout + result.stderr
                    print(f"{exercise['id']} {key}: {result.stdout.strip().splitlines()[-1]}")
        for code in re.findall(r"```python\n(.*?)```", exercise["prompt"], re.S):
            expected = re.search(r"```text\n(.*?)```", exercise["answer"], re.S)
            assert expected is not None
            assert run_code(code) == expected.group(1), exercise["id"]
    questions: list[dict[str, Any]] = yaml.safe_load((ROOT / "quiz.yaml").read_text())["questions"]
    for question in questions:
        if question["type"] == "output":
            correct = [option["text"] for option in question["options"] if option.get("correct")]
            assert len(correct) == 1
            assert run_code(question["code"]).strip() == correct[0], question["id"]
    print("Code-reading exercises and output quiz answers match")


async def check_overlapping_ids(source: str) -> None:
    namespace: dict[str, Any] = {"__name__": "correlation_review"}
    exec(compile(source, "correlation.py", "exec"), namespace)
    app = cast(FastAPI, namespace["app"])
    barrier = asyncio.Barrier(2)

    @app.get("/review-overlap/{label}")
    async def overlap(label: str, request: Request) -> dict[str, str]:
        own_id: str = request.state.request_id
        # Both requests enter before either can return; no sleep-based race.
        await asyncio.wait_for(barrier.wait(), timeout=5)
        return {"label": label, "request_id": own_id}

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        responses = await asyncio.gather(
            client.get("/review-overlap/a"), client.get("/review-overlap/b")
        )
    assert {response.json()["label"] for response in responses} == {"a", "b"}
    assert len({response.headers["X-Request-ID"] for response in responses}) == 2
    for response in responses:
        assert response.status_code == 200
        assert response.json()["request_id"] == response.headers["X-Request-ID"]


async def verify_concurrency() -> None:
    source = (ROOT / "correlation.py").read_text()
    await check_overlapping_ids(source)
    mutant = source.replace(
        "request.state.request_id = uuid4().hex",
        "request.state.request_id = uuid4().hex\n    app.state.latest_id = request.state.request_id",
    ).replace(
        'response.headers["X-Request-ID"] = request.state.request_id',
        'response.headers["X-Request-ID"] = app.state.latest_id',
    )
    try:
        await check_overlapping_ids(mutant)
    except AssertionError:
        print("Overlapping IDs: correct code passes; shared-state mutation fails")
    else:
        raise AssertionError("Concurrency check failed to catch shared current-request state")


async def verify_streaming() -> None:
    app = FastAPI()
    ready = asyncio.Event()
    messages: list[Message] = []
    observed: list[str] = []

    async def chunks() -> AsyncIterator[bytes]:
        await asyncio.wait_for(ready.wait(), timeout=5)
        yield b"first chunk"
        raise RuntimeError("late stream failure")

    @app.middleware("http")
    async def timing(request: Request, call_next: RequestResponseEndpoint) -> Response:
        response = await call_next(request)
        observed.append("response ready")
        ready.set()
        return response

    @app.get("/stream")
    async def stream() -> StreamingResponse:
        return StreamingResponse(chunks())

    async def receive() -> Message:
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message: Message) -> None:
        messages.append(dict(message))
        if message["type"] == "http.response.body":
            observed.append("body sent")

    scope: Scope = {
        "type": "http", "asgi": {"version": "3.0", "spec_version": "2.4"},
        "http_version": "1.1", "method": "GET", "scheme": "http",
        "path": "/stream", "raw_path": b"/stream", "root_path": "",
        "query_string": b"", "headers": [], "server": ("test", 80),
        "client": ("test", 1234),
    }
    try:
        await app(scope, receive, send)
    except RuntimeError as exc:
        assert str(exc) == "late stream failure"
    else:
        raise AssertionError("Late stream failure was swallowed")
    starts = [message for message in messages if message["type"] == "http.response.start"]
    assert len(starts) == 1 and starts[0]["status"] == 200
    assert observed[0] == "response ready" and "body sent" in observed
    print("Streaming: response ready precedes body; late failure cannot send a second start")


def verify_validation_and_context() -> None:
    app = FastAPI(debug=False)
    value: ContextVar[str] = ContextVar("review_value", default="before")
    observed: list[str] = []

    @app.middleware("http")
    async def inspect_context(request: Request, call_next: RequestResponseEndpoint) -> Response:
        token = value.set("before")
        try:
            response = await call_next(request)
            observed.append(value.get())
            return response
        finally:
            value.reset(token)

    @app.get("/bad", response_model=dict[str, int])
    async def bad() -> dict[str, str]:
        return {"count": "private-invalid-output"}

    @app.get("/context")
    async def context() -> dict[str, str]:
        value.set("endpoint")
        return {"value": value.get()}

    with TestClient(app, raise_server_exceptions=False) as client:
        response = client.get("/bad")
        assert response.status_code == 500 and "private" not in response.text
        assert client.get("/context").json() == {"value": "endpoint"}
    assert observed == ["before"]
    with TestClient(app) as client:
        try:
            client.get("/bad")
        except ResponseValidationError:
            pass
        else:
            raise AssertionError("Default TestClient did not raise")
    print("Response validation: safe 500 and default re-raise; ContextVar reassignment stays in inner task")


async def async_checks() -> None:
    await verify_concurrency()
    await verify_streaming()


if __name__ == "__main__":
    verify_outputs()
    verify_validation_and_context()
    asyncio.run(async_checks())
