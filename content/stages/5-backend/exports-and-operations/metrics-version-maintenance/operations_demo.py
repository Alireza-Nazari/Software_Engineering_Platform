"""A single-process teaching service; run with Python 3.13 and Flask 3.1.2."""

from collections import Counter
from dataclasses import dataclass, field
from threading import Lock

from flask import Flask, Response, jsonify, render_template_string, request


@dataclass(frozen=True)
class Build:
    release: str
    revision: str


@dataclass
class Operations:
    build: Build
    maintenance: bool = False
    completed: Counter[tuple[str, str]] = field(default_factory=Counter)
    lock: Lock = field(default_factory=Lock)

    def set_maintenance(self, enabled: bool) -> None:
        with self.lock:
            self.maintenance = enabled

    def is_maintenance(self) -> bool:
        with self.lock:
            return self.maintenance

    def record(self, route: str, status_class: str) -> None:
        with self.lock:
            self.completed[route, status_class] += 1

    def metrics(self) -> str:
        with self.lock:
            snapshot = sorted(self.completed.items())
            paused = int(self.maintenance)
        lines = [
            "# HELP report_requests_total Completed report HTTP responses.",
            "# TYPE report_requests_total counter",
        ]
        for (route, status_class), value in snapshot:
            lines.append(
                f'report_requests_total{{route="{route}",'
                f'status_class="{status_class}"}} {value}'
            )
        lines.extend([
            "# HELP report_maintenance Whether new report work is blocked.",
            "# TYPE report_maintenance gauge",
            f"report_maintenance {paused}",
        ])
        return "\n".join(lines) + "\n"


PANEL = '<p id="status" role="status">{{ message }}</p>'
PAGE = '''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Report status</title></head>
<body><main><h1>Report service</h1>
<p id="status" role="status">{{ message }}</p>
<a href="/ops" hx-get="/ops/status" hx-target="#status" hx-swap="outerHTML">
Refresh status</a>
</main></body></html>'''


def create_app(state: Operations) -> Flask:
    app = Flask(__name__)

    @app.before_request
    def admission_gate() -> Response | None:
        # A GET representation cannot enable or disable maintenance.
        if request.endpoint in {"report", "create_report"} and state.is_maintenance():
            response = jsonify(error="maintenance", message="Try again later.")
            response.status_code = 503
            response.headers["Retry-After"] = "60"
            return response
        return None

    @app.after_request
    def finish(response: Response) -> Response:
        response.headers["Cache-Control"] = "no-store"
        if request.endpoint in {"report", "create_report"}:
            rule = request.url_rule
            assert rule is not None
            state.record(rule.rule, f"{response.status_code // 100}xx")
        return response

    @app.get("/reports/<int:report_id>")
    def report(report_id: int) -> Response:
        return jsonify(report_id=report_id, status="ready")

    @app.post("/reports")
    def create_report() -> Response:
        # A real handler would authorize and enqueue one job here.
        response = jsonify(status="accepted")
        response.status_code = 202
        return response

    @app.get("/metrics")
    def metrics() -> Response:
        return Response(
            state.metrics(),
            content_type="text/plain; version=0.0.4; charset=utf-8",
        )

    @app.get("/version")
    def version() -> Response:
        return jsonify(release=state.build.release, revision=state.build.revision)

    @app.get("/livez")
    def live() -> Response:
        return Response("alive\n", mimetype="text/plain")

    @app.get("/readyz")
    def ready() -> Response:
        paused = state.is_maintenance()
        return Response(
            "not ready\n" if paused else "ready\n",
            status=503 if paused else 200,
            mimetype="text/plain",
        )

    def message() -> str:
        return "Reports paused" if state.is_maintenance() else "Reports available"

    @app.get("/ops")
    def ops_page() -> Response:
        return Response(render_template_string(PAGE, message=message()), mimetype="text/html")

    @app.get("/ops/status")
    def ops_status() -> Response:
        return Response(render_template_string(PANEL, message=message()), mimetype="text/html")

    return app


def main() -> None:
    state = Operations(Build("2026.11.12.1", "a1b2c3d"))
    client = create_app(state).test_client()
    version = client.get("/version")
    print("version:", version.status_code, version.get_json())
    print("report:", client.get("/reports/7").status_code)
    state.set_maintenance(True)
    refused = client.post("/reports")
    print("maintenance:", refused.status_code, refused.headers["Retry-After"])
    print("cache:", refused.headers["Cache-Control"])
    print("health:", client.get("/livez").status_code, client.get("/readyz").status_code)
    print("fragment:", client.get("/ops/status").get_data(as_text=True))
    print(client.get("/metrics").get_data(as_text=True), end="")
    state.set_maintenance(False)
    print("resumed:", client.post("/reports").status_code)


if __name__ == "__main__":
    main()
