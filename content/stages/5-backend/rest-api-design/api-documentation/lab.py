"""A local documentation lab. Python 3.13; no Python dependencies."""

import argparse
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

SPEC = {
    "openapi": "3.0.3",
    "info": {"title": "Readiness API", "version": "1.0.0",
             "description": "Read the service's readiness. No credentials are needed.",
             "license": {"name": "Apache-2.0", "url": "https://www.apache.org/licenses/LICENSE-2.0"}},
    "servers": [{"url": "/", "description": "This local lab"}],
    "tags": [{"name": "Operations", "description": "Service readiness checks."}],
    "paths": {
        "/status": {
            "get": {
                "tags": ["Operations"],
                "operationId": "getStatus",
                "security": [],
                "summary": "Read service readiness",
                "description": "Returns ready for this demonstration. Does not change data.",
                "responses": {
                    "200": {
                        "description": "The demonstration service is ready.",
                        "content": {
                            "application/json": {
                                "schema": {
                                    "type": "object", "required": ["state"],
                                    "properties": {
                                        "state": {"type": "string", "enum": ["ready"]}
                                    },
                                },
                                "example": {"state": "ready"},
                            }
                        },
                    }
                },
            }
        }
    },
}

SWAGGER = """<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Readiness API — Swagger UI</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.34.1/swagger-ui.css">
</head><body><div id="swagger-ui"></div>
<script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.34.1/swagger-ui-bundle.js"></script>
<script>
SwaggerUIBundle({
  url: "/openapi.json",
  dom_id: "#swagger-ui",
  deepLinking: true,
  supportedSubmitMethods: ["get"],
  validatorUrl: null,
  persistAuthorization: false
});
</script></body></html>"""

REDOC = """<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Readiness API — Redoc CE</title>
</head><body>
<redoc spec-url="/openapi.json" disable-telemetry="true"></redoc>
<script type="module" src="https://cdn.jsdelivr.net/npm/redoc@3.1.0/bundles/redoc.standalone.js"></script>
</body></html>"""


def response_for(path: str) -> tuple[int, str, bytes]:
    if path == "/openapi.json":
        return 200, "application/json", json.dumps(SPEC).encode()
    if path == "/status":
        return 200, "application/json", b'{"state": "ready"}'
    if path in ("/docs/", "/redoc/"):
        page = SWAGGER if path == "/docs/" else REDOC
        return 200, "text/html; charset=utf-8", page.encode()
    return 404, "application/json", b'{"error": "not found"}'


class Handler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        status, media_type, body = response_for(urlsplit(self.path).path)
        self.send_response(status)
        self.send_header("Content-Type", media_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    if args.check:
        for path in ("/docs/", "/redoc/", "/openapi.json", "/status"):
            status, media_type, body = response_for(path)
            assert status == 200
            print(f"{path}: {status} {media_type}")
        assert json.loads(body) == {"state": "ready"}
        return
    with ThreadingHTTPServer(("127.0.0.1", 18765), Handler) as server:
        print("Swagger UI: http://127.0.0.1:18765/docs/", flush=True)
        print("Redoc CE: http://127.0.0.1:18765/redoc/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
