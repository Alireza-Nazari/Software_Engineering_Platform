"""Local-only browser upload lab. Never point this emulator demo at a real bucket."""
from __future__ import annotations

import argparse
import json
import logging
from dataclasses import dataclass
from http.server import BaseHTTPRequestHandler, HTTPServer
from threading import Thread
from typing import Any
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlsplit
from urllib.request import Request, urlopen
from uuid import uuid4

import boto3
from botocore.config import Config
from botocore.exceptions import ClientError
from moto.server import ThreadedMotoServer

BUCKET = "academy-attachments"
ORIGIN = "http://127.0.0.1:18765"
LIMIT = 1024
PAGE = b'''<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta name="color-scheme" content="light dark"><title>Direct upload lab</title>
<style>body {max-width: 42rem; margin: 1rem; font-family: sans-serif;} input {max-width: 100%;}</style>
<h1>Upload a short UTF-8 text attachment</h1>
<p>Local demo user: Alice. Choose a nonempty text file of at most 1,024 bytes.</p>
<form id="upload"><label>Text file <input id="file" type="file" required></label>
<button>Upload</button></form><p id="status" role="status"></p>
<script>
const form = document.querySelector('#upload');
const status = document.querySelector('#status');
async function api(path, data) {
  const response = await fetch(path, {
    method: 'POST', headers: {'Content-Type': 'application/json', 'X-Lab': '1'},
    body: JSON.stringify(data)
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  form.querySelector('button').disabled = true;
  try {
    const file = document.querySelector('#file').files[0];
    const ticket = await api('/uploads', {size: file.size});
    status.textContent = 'Uploading directly to storage...';
    const response = await fetch(ticket.url, {
      method: ticket.method, headers: ticket.headers, body: file, credentials: 'omit'
    });
    if (!response.ok) throw new Error(`Storage returned ${response.status}`);
    const result = await api('/complete', {upload_id: ticket.upload_id});
    status.textContent = `State: ${result.state}. `;
    const link = document.createElement('a');
    link.href = result.download_url;
    link.textContent = 'Download verified attachment';
    status.append(link);
  } catch (error) {
    status.textContent = error.message;
  } finally {
    form.querySelector('button').disabled = false;
  }
});
</script></html>'''


def client(endpoint: str) -> Any:
    # Explicit fake credentials prevent ambient credential discovery.
    return boto3.client(
        "s3", endpoint_url=endpoint, region_name="us-east-1",
        aws_access_key_id="testing", aws_secret_access_key="testing",
        config=Config(signature_version="s3v4", s3={"addressing_style": "path"}),
    )


def signed_put(s3: Any, key: str) -> str:
    return str(s3.generate_presigned_url(
        "put_object", Params={"Bucket": BUCKET, "Key": key,
                              "ContentType": "text/plain", "IfNoneMatch": "*"},
        ExpiresIn=300, HttpMethod="PUT",
    ))


@dataclass
class Upload:
    owner: str
    key: str
    size: int
    state: str = "pending"


class Uploads:
    def __init__(self, s3: Any) -> None:
        self.s3 = s3
        self.rows: dict[str, Upload] = {}

    def initiate(self, owner: str, size: int) -> dict[str, Any]:
        if type(size) is not int or not 1 <= size <= LIMIT:
            raise ValueError("size must be 1 through 1024 bytes")
        upload_id = uuid4().hex
        key = f"pending/{owner}/{upload_id}"
        self.rows[upload_id] = Upload(owner, key, size)
        return {"upload_id": upload_id, "method": "PUT", "url": signed_put(self.s3, key),
                "headers": {"Content-Type": "text/plain", "If-None-Match": "*"}}

    def complete(self, owner: str, upload_id: str) -> dict[str, str]:
        row = self.rows.get(upload_id)
        if row is None or row.owner != owner:
            raise PermissionError("unknown upload for this user")
        if row.state == "rejected":
            raise ValueError("upload was rejected; start a new attempt")
        if row.state == "pending":
            head = self.s3.head_object(Bucket=BUCKET, Key=row.key)
            if head["ContentLength"] != row.size or head["ContentType"] != "text/plain":
                row.state = "rejected"
                raise ValueError("stored metadata does not match the upload record")
            body = self.s3.get_object(Bucket=BUCKET, Key=row.key)["Body"]
            try:
                data = body.read(LIMIT + 1)
            finally:
                body.close()
            try:
                data.decode("utf-8")
                if len(data) != row.size or b"\x00" in data:
                    raise ValueError("invalid text attachment")
            except (UnicodeDecodeError, ValueError) as error:
                row.state = "rejected"
                raise ValueError("invalid text attachment") from error
            # A new server-only key separates accepted bytes from the upload URL.
            ready_key = f"ready/{owner}/{upload_id}"
            self.s3.put_object(Bucket=BUCKET, Key=ready_key, Body=data,
                               ContentType="text/plain",
                               ContentDisposition='attachment; filename="attachment.txt"')
            row.state = "ready"
        url = self.s3.generate_presigned_url(
            "get_object", Params={"Bucket": BUCKET, "Key": f"ready/{owner}/{upload_id}"},
            ExpiresIn=60,
        )
        return {"state": row.state, "download_url": str(url)}


def handler(uploads: Uploads) -> type[BaseHTTPRequestHandler]:
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: Any) -> None:
            pass  # Do not record bearer URLs in local access logs.

        def reply(self, status: int, payload: dict[str, Any]) -> None:
            data = json.dumps(payload).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self) -> None:
            if self.path != "/":
                self.reply(404, {"error": "not found"})
                return
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(PAGE)))
            self.end_headers()
            self.wfile.write(PAGE)

        def do_POST(self) -> None:
            # This isolates the loopback demo; it is not a login system.
            if self.headers.get("X-Lab") != "1" or self.headers.get("Origin") not in (None, ORIGIN):
                self.reply(403, {"error": "local demo requests only"})
                return
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if not 1 <= length <= 2048:
                    raise ValueError("invalid request length")
                payload = json.loads(self.rfile.read(length))
                if not isinstance(payload, dict):
                    raise ValueError("expected a JSON object")
                if self.path == "/uploads":
                    result = uploads.initiate("alice", payload["size"])
                elif self.path == "/complete":
                    if not isinstance(payload.get("upload_id"), str):
                        raise ValueError("upload_id must be a string")
                    result = uploads.complete("alice", payload["upload_id"])
                else:
                    self.reply(404, {"error": "not found"})
                    return
                self.reply(200, result)
            except PermissionError as error:
                self.reply(403, {"error": str(error)})
            except (ValueError, KeyError, TypeError):
                self.reply(400, {"error": "invalid upload request or stored content"})
            except ClientError:
                self.reply(409, {"error": "storage verification failed; retry completion"})
    return Handler


def request_json(path: str, payload: dict[str, Any]) -> dict[str, Any]:
    request = Request(ORIGIN + path, data=json.dumps(payload).encode(),
                      headers={"Content-Type": "application/json", "X-Lab": "1", "Origin": ORIGIN})
    with urlopen(request, timeout=5) as response:
        result: dict[str, Any] = json.load(response)
        return result


def self_test(uploads: Uploads) -> None:
    ticket = request_json("/uploads", {"size": 6})
    preflight = Request(ticket["url"], method="OPTIONS", headers={
        "Origin": ORIGIN, "Access-Control-Request-Method": "PUT",
        "Access-Control-Request-Headers": "content-type,if-none-match"})
    with urlopen(preflight, timeout=5) as response:
        assert response.headers["Access-Control-Allow-Origin"] == ORIGIN
    print("CORS preflight: origin allowed")
    put = Request(ticket["url"], data=b"hello\n", method="PUT", headers=ticket["headers"])
    with urlopen(put, timeout=5) as response:
        assert response.status == 200
    print("direct PUT: 200")
    try:
        urlopen(put, timeout=5).close()
        raise AssertionError("overwrite succeeded")
    except HTTPError as error:
        assert error.code == 412
    print("repeat conditional PUT: 412")
    ready = request_json("/complete", {"upload_id": ticket["upload_id"]})
    assert ready["state"] == "ready"
    assert request_json("/complete", {"upload_id": ticket["upload_id"]})["state"] == "ready"
    print("completion and retry: ready")
    with urlopen(ready["download_url"], timeout=5) as response:
        assert response.read() == b"hello\n"
    print("download: hello")
    try:
        uploads.complete("bob", ticket["upload_id"])
        raise AssertionError("wrong owner accepted")
    except PermissionError:
        print("wrong owner: denied")
    bad = request_json("/uploads", {"size": 2})
    with urlopen(Request(bad["url"], data=b"longer", method="PUT", headers=bad["headers"]), timeout=5):
        pass
    try:
        request_json("/complete", {"upload_id": bad["upload_id"]})
        raise AssertionError("wrong size accepted")
    except HTTPError as error:
        assert error.code == 400
    print("wrong stored size: rejected")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sign-only", action="store_true")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    s3 = client("http://127.0.0.1:18766")
    if args.sign_only:
        url = urlsplit(signed_put(s3, "pending/alice/example"))
        query = parse_qs(url.query)
        print("path:", url.path)
        print("expires:", query["X-Amz-Expires"][0])
        print("signed headers:", query["X-Amz-SignedHeaders"][0])
        return
    logging.getLogger("werkzeug").setLevel(logging.ERROR)
    storage = ThreadedMotoServer(ip_address="127.0.0.1", port=18766, verbose=False)
    storage.start()
    app = None
    try:
        s3.create_bucket(Bucket=BUCKET)
        s3.put_bucket_cors(Bucket=BUCKET, CORSConfiguration={"CORSRules": [{
            "AllowedOrigins": [ORIGIN], "AllowedMethods": ["PUT", "GET"],
            "AllowedHeaders": ["content-type", "if-none-match"], "MaxAgeSeconds": 60,
        }]})
        uploads = Uploads(s3)
        app = HTTPServer(("127.0.0.1", 18765), handler(uploads))
        if args.self_test:
            thread = Thread(target=app.serve_forever, daemon=True)
            thread.start()
            try:
                self_test(uploads)
            finally:
                app.shutdown()
                thread.join()
        else:
            print("Open http://127.0.0.1:18765 (Ctrl-C stops the lab)", flush=True)
            app.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        if app is not None:
            app.server_close()
        storage.stop()


if __name__ == "__main__":
    main()
