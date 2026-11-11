import json
import re

Record = tuple[str, bytes, str]  # owner, content, display name
Response = tuple[int, dict[str, str], bytes]

def reply(status: int, body: bytes, media: str) -> Response:
    return status, {
        "Content-Type": media,
        "Content-Length": str(len(body)),
        "Cache-Control": "private, no-store",
    }, body

def route(
    records: dict[str, Record], method: str, path: str, user: str,
    body: bytes = b"", media: str = "text/plain; charset=utf-8", name: str = "",
) -> Response:
    if method == "POST" and path == "/files":
        if media != "text/plain; charset=utf-8":
            return reply(415, b"unsupported type", "text/plain")
        if len(body) > 16:
            return reply(413, b"too large", "text/plain")
        try:
            body.decode("utf-8")
        except UnicodeDecodeError:
            return reply(422, b"invalid UTF-8", "text/plain")
        file_id = f"f{len(records) + 1}"
        records[file_id] = (user, body, name)
        metadata = json.dumps({"id": file_id, "size": len(body), "status": "ready"})
        status, headers, payload = reply(201, metadata.encode(), "application/json")
        headers["Location"] = f"/files/{file_id}"
        return status, headers, payload

    parts = path.strip("/").split("/")
    if method == "GET" and len(parts) == 2 and parts[0] == "files":
        record = records.get(parts[1])
        if record is None or record[0] != user:
            return reply(404, b"not found", "text/plain")
        info = {"id": parts[1], "size": len(record[1]), "name": record[2]}
        return reply(200, json.dumps(info).encode(), "application/json")
    if len(parts) == 3 and parts[0] == "files" and parts[2] == "content":
        record = records.get(parts[1])
        if record is None or record[0] != user:
            return reply(404, b"not found", "text/plain")
        if method not in {"GET", "HEAD"}:
            status, headers, payload = reply(405, b"method not allowed", "text/plain")
            headers["Allow"] = "GET, HEAD"
            return status, headers, payload
        status, headers, payload = reply(200, record[1], "text/plain; charset=utf-8")
        # Use the stored display name only if it is plain; else fall back to the ID.
        safe = re.fullmatch(r"[A-Za-z0-9._ -]{1,64}", record[2])
        shown = record[2] if safe else f"{parts[1]}.txt"
        headers["Content-Disposition"] = f'attachment; filename="{shown}"'
        headers["X-Content-Type-Options"] = "nosniff"
        return status, headers, payload
    return reply(404, b"not found", "text/plain")

def endpoint(
    records: dict[str, Record], method: str, path: str, user: str,
    body: bytes = b"", media: str = "text/plain; charset=utf-8", name: str = "",
) -> Response:
    status, headers, payload = route(records, method, path, user, body, media, name)
    return status, headers, b"" if method == "HEAD" else payload

records: dict[str, Record] = {}
status, headers, payload = endpoint(records, "POST", "/files", "alice", b"paid", name="receipt.txt")
print("upload:", status, headers["Location"])
content_path = headers["Location"] + "/content"
status, headers, payload = endpoint(records, "GET", content_path, "alice")
print("owner:", status, payload)
print("disposition:", headers["Content-Disposition"])
print("other user:", endpoint(records, "GET", content_path, "bob")[0])
status, headers, payload = endpoint(records, "HEAD", content_path, "alice")
print("bob metadata:", endpoint(records, "GET", "/files/f1", "bob")[0])
print("HEAD:", status, headers["Content-Length"], len(payload))
print("oversize:", endpoint(records, "POST", "/files", "alice", b"x" * 17)[0])
status, headers, payload = endpoint(records, "POST", "/files", "alice", b"ok", name='a"b.txt')
status, headers, payload = endpoint(records, "GET", headers["Location"] + "/content", "alice")
print("unsafe name:", headers["Content-Disposition"])
