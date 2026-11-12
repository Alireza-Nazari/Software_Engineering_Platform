"""Local transport lab; in-memory quarantine and a fixed test identity, no server."""

from collections.abc import AsyncIterator
from dataclasses import dataclass
from pathlib import PurePosixPath
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Request
from fastapi.testclient import TestClient
from starlette.datastructures import UploadFile
from starlette.types import Message

FILE_LIMIT = 32
BODY_LIMIT = 4096
CAPTION_LIMIT = 40  # bytes, not characters


def validate_note(filename: str, media_type: str, payload: bytes) -> None:
    if not 1 <= len(payload) <= FILE_LIMIT:
        raise ValueError("size")
    if not filename or len(filename) > 100:
        raise ValueError("name")
    if any(c in filename for c in "/\\:") or any(ord(c) < 32 for c in filename):
        raise ValueError("name")
    if PurePosixPath(filename).suffix.lower() != ".txt":
        raise ValueError("extension")
    if media_type.lower() != "text/plain":
        raise ValueError("media type")
    try:
        text = payload.decode("utf-8", errors="strict")
    except UnicodeDecodeError as exc:
        raise ValueError("encoding") from exc
    if any(not (c.isprintable() or c in "\n\r\t") for c in text):
        raise ValueError("text controls")


@dataclass(frozen=True)
class PendingUpload:
    owner: str
    display_name: str
    payload: bytes
    state: str = "quarantined"


app = FastAPI()
quarantine: dict[str, PendingUpload] = {}


async def bounded_body(chunks: AsyncIterator[bytes], limit: int) -> bytes:
    body = bytearray()
    async for chunk in chunks:
        if len(body) + len(chunk) > limit:
            raise HTTPException(413, "request too large")
        body.extend(chunk)
    return bytes(body)


@app.post("/attachments", status_code=202)
async def upload(request: Request) -> dict[str, str | int]:
    # A fixed test identity is NOT authentication. This app runs only in TestClient.
    owner = "test-user"
    outer_type = request.headers.get("content-type", "").split(";", 1)[0].lower()
    if outer_type != "multipart/form-data":
        raise HTTPException(415, "use multipart/form-data")
    body = await bounded_body(request.stream(), BODY_LIMIT)

    # Replay the bounded body into the framework's multipart parser.
    delivered = False

    async def receive() -> Message:
        nonlocal delivered
        if delivered:
            return {"type": "http.disconnect"}
        delivered = True
        return {"type": "http.request", "body": body, "more_body": False}

    parsed_request = Request(request.scope, receive)
    # max_part_size caps each ordinary field. Keep it above CAPTION_LIMIT so the
    # handler's own byte check below produces the clear "caption too long" error.
    async with parsed_request.form(max_files=1, max_fields=1, max_part_size=256) as form:
        if set(form) != {"file", "caption"}:
            raise HTTPException(400, "expected file and caption")
        candidate = form["file"]
        caption = form["caption"]
        if not isinstance(candidate, UploadFile) or not isinstance(caption, str):
            raise HTTPException(400, "wrong field types")
        if len(caption.encode("utf-8")) > CAPTION_LIMIT:
            raise HTTPException(400, "caption too long")
        payload = await candidate.read(FILE_LIMIT + 1)
        media_type = (candidate.content_type or "").split(";", 1)[0].strip()
        filename = candidate.filename or ""
        try:
            validate_note(filename, media_type, payload)
        except ValueError as exc:
            status = 413 if str(exc) == "size" and payload else 422
            raise HTTPException(status, str(exc)) from exc
        key = uuid4().hex
        while key in quarantine:
            key = uuid4().hex
        quarantine[key] = PendingUpload(owner, filename, payload)
    return {"id": key, "state": "quarantined", "size": len(payload)}


def main() -> None:
    quarantine.clear()
    with TestClient(app) as client:
        cases = [
            ("valid", "report", "note.txt", b"hello\n", "text/plain", 202),
            ("at limit", "report", "note.txt", b"a" * 32, "text/plain", 202),
            ("over limit", "report", "note.txt", b"a" * 33, "text/plain", 413),
            ("wrong type", "report", "note.txt", b"hello", "image/png", 422),
            ("invalid text", "report", "note.txt", b"\xff", "text/plain", 422),
            ("path name", "report", "../note.txt", b"hello", "text/plain", 422),
            ("long caption", "c" * 41, "note.txt", b"hello", "text/plain", 400),
            ("21-char caption", "é" * 21, "note.txt", b"hello", "text/plain", 400),
            ("body cap", "report", "note.txt", b"a" * 4097, "text/plain", 413),
        ]
        for label, caption, filename, payload, media_type, expected in cases:
            response = client.post(
                "/attachments", data={"caption": caption},
                files={"file": (filename, payload, media_type)},
            )
            assert response.status_code == expected, response.text
            print(label, response.status_code)
        duplicate = client.post(
            "/attachments", data={"caption": "report"},
            files=[("file", ("a.txt", b"a", "text/plain")),
                   ("file", ("b.txt", b"b", "text/plain"))],
        )
        assert duplicate.status_code == 400
        print("duplicate", duplicate.status_code)
        malformed = client.post(
            "/attachments", content=b"hello",
            headers={"Content-Type": "multipart/form-data"},
        )
        assert malformed.status_code == 400
        print("missing boundary", malformed.status_code)
    assert len(quarantine) == 2
    assert all(item.state == "quarantined" for item in quarantine.values())
    print("stored", len(quarantine), "quarantined; published", 0)


if __name__ == "__main__":
    main()
