"""Exercise HTTP contracts without a listening server or external services."""

from flask import render_template_string

from operations_demo import Build, Operations, PANEL, create_app


def main() -> None:
    state = Operations(Build("2026.11.12.1", "a1b2c3d"))
    app = create_app(state)
    client = app.test_client()
    for report_id in (7, 8, 9000):
        assert client.get(f"/reports/{report_id}").status_code == 200
    before = client.get("/metrics")
    assert before.headers["Content-Type"] == "text/plain; version=0.0.4; charset=utf-8"
    assert 'route="/reports/<int:report_id>",status_class="2xx"} 3\n' in before.text
    assert "9000" not in before.text
    assert client.get("/metrics").text == before.text
    print("metrics: bounded route labels; reads do not reset counters")

    version = client.get("/version")
    assert version.get_json() == {"release": "2026.11.12.1", "revision": "a1b2c3d"}
    assert version.headers["Cache-Control"] == "no-store"
    assert client.get("/version").data == version.data
    print("version: fixed build fields; no-store")

    state.set_maintenance(True)
    for method, path in (("GET", "/reports/7"), ("POST", "/reports")):
        response = client.open(path, method=method)
        assert response.status_code == 503
        assert response.headers["Retry-After"] == "60"
        assert response.headers["Cache-Control"] == "no-store"
        assert response.get_json()["error"] == "maintenance"
    assert client.get("/livez").status_code == 200
    assert client.get("/readyz").status_code == 503
    for path in ("/metrics", "/version", "/ops", "/ops/status"):
        assert client.get(path).status_code == 200
    assert "report_maintenance 1\n" in client.get("/metrics").text
    assert client.get("/ops/status?maintenance=false").text == '<p id="status" role="status">Reports paused</p>'
    assert state.is_maintenance()
    print("maintenance: blocks work; preserves diagnostics; GET cannot toggle")

    full = client.get("/ops").text
    fragment = client.get("/ops/status").text
    assert "<!doctype html>" in full and 'hx-get="/ops/status"' in full
    assert '<html' not in fragment and 'id="status"' in fragment
    with app.app_context():
        escaped = render_template_string(PANEL, message="<script>alert(1)</script>")
    assert "<script>" not in escaped and "&lt;script&gt;" in escaped
    state.set_maintenance(False)
    assert client.post("/reports").status_code == 202
    assert client.get("/readyz").status_code == 200
    print("rendering: page and fragment contracts; escaping; recovery")


if __name__ == "__main__":
    main()
