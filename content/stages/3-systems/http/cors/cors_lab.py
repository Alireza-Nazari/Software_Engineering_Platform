"""Print constructed CORS messages offline; never open a socket.

This fixed-endpoint teaching policy is not browser or production middleware.
Run from the repository root with Python 3.13 or later.
"""

import argparse

APP = "https://reports.example.test"
TRUSTED_ORIGINS = frozenset({APP, "https://audit.example.test"})
ALLOWED_HEADERS = frozenset({"content-type", "x-request-id"})


def sharing_headers(origin: str | None) -> dict[str, str]:
    # Keep each response independent, including denied and no-Origin cases.
    headers = {"Vary": "Origin", "Cache-Control": "no-store"}
    if origin in TRUSTED_ORIGINS:
        assert origin is not None
        headers["Access-Control-Allow-Origin"] = origin
        headers["Access-Control-Allow-Credentials"] = "true"
    return headers


def preflight(
    origin: str | None, method: str, requested_headers: str
) -> tuple[int, dict[str, str]]:
    """Inputs are a single origin and syntactically valid header-name tokens."""
    names = {name.strip().lower() for name in requested_headers.split(",") if name.strip()}
    if origin not in TRUSTED_ORIGINS or method != "PATCH" or not names <= ALLOWED_HEADERS:
        return 403, {"Vary": "Origin", "Cache-Control": "no-store"}
    headers = sharing_headers(origin)
    headers.update({
        "Access-Control-Allow-Methods": "PATCH",
        "Access-Control-Allow-Headers": "content-type, x-request-id",
        "Access-Control-Max-Age": "300",
    })
    return 204, headers


def actual_response(origin: str | None, can_edit: bool) -> tuple[int, dict[str, str], str]:
    """can_edit is a supplied authorization result, not a check of the origin."""
    headers = sharing_headers(origin)
    headers.update({"Content-Type": "application/json", "X-Request-Id": "demo-7"})
    if origin in TRUSTED_ORIGINS:
        headers["Access-Control-Expose-Headers"] = "X-Request-Id"
    if not can_edit:
        return 403, headers, '{"error":"edit denied"}'
    return 200, headers, '{"saved":true}'


def print_message(start: str, headers: dict[str, str], body: str = "") -> None:
    print(start)
    for name, value in headers.items():
        print(f"{name}: {value}")
    print()
    if body:
        print(body, end="")


def check_policy() -> None:
    """Regressions for this fixed server policy, not browser conformance tests."""
    origin: str | None
    denied = [None, "null", "", APP + "/", APP + ".other.test", APP + ":8443"]
    for origin in sorted(TRUSTED_ORIGINS):
        assert sharing_headers(origin) == {
            "Vary": "Origin", "Cache-Control": "no-store",
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Credentials": "true",
        }
    for origin in denied:
        assert sharing_headers(origin) == {"Vary": "Origin", "Cache-Control": "no-store"}
    print("PASS exact origins and cache fields")

    for origin in sorted(TRUSTED_ORIGINS):
        status, headers = preflight(origin, "PATCH", " Content-Type, X-Request-Id ")
        assert status == 204
        assert headers == {
            **sharing_headers(origin),
            "Access-Control-Allow-Methods": "PATCH",
            "Access-Control-Allow-Headers": "content-type, x-request-id",
            "Access-Control-Max-Age": "300",
        }
    for origin, method, names in [
        (APP, "patch", "content-type"),
        (APP, "DELETE", "content-type"),
        (APP, "PATCH", "content-type, authorization"),
        (APP, "PATCH", "x-admin"),
        *[(origin, "PATCH", "content-type") for origin in denied],
    ]:
        status, headers = preflight(origin, method, names)
        assert status == 403 and "Access-Control-Allow-Origin" not in headers
    print("PASS preflight method and header policy")

    for origin in [*sorted(TRUSTED_ORIGINS), *denied]:
        for can_edit in [False, True]:
            status, headers, body = actual_response(origin, can_edit)
            assert status == (200 if can_edit else 403)
            assert body == ('{"saved":true}' if can_edit else '{"error":"edit denied"}')
            assert headers == {
                **sharing_headers(origin),
                "Content-Type": "application/json", "X-Request-Id": "demo-7",
                **({"Access-Control-Expose-Headers": "X-Request-Id"}
                   if origin in TRUSTED_ORIGINS else {}),
            }
    print("PASS authorization results and error sharing")

    for origin in [*sorted(TRUSTED_ORIGINS), *denied]:
        first = sharing_headers(origin)
        second = sharing_headers(origin)
        assert first is not second
        first["Vary"] = "changed"
        first["Access-Control-Allow-Origin"] = "changed"
        assert second == sharing_headers(origin)
        assert second["Vary"] == "Origin"
        assert second.get("Access-Control-Allow-Origin") != "changed"
    print("PASS independent response dictionaries")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("case", choices=("preflight", "denied", "actual", "error", "check"))
    case = parser.parse_args().case
    if case == "check":
        check_policy()
        return
    origin = "https://untrusted.example.test" if case == "denied" else APP
    print("Constructed fixture; no network request.")
    if case in {"preflight", "denied"}:
        print_message("OPTIONS /reports/7 HTTP/1.1", {
            "Host": "api.example.test",
            "Origin": origin,
            "Access-Control-Request-Method": "PATCH",
            "Access-Control-Request-Headers": "content-type,x-request-id",
        })
        status, headers = preflight(origin, "PATCH", "content-type,x-request-id")
        reason = "No Content" if status == 204 else "Forbidden"
        print_message(f"HTTP/1.1 {status} {reason}", headers)
    else:
        status, headers, body = actual_response(origin, can_edit=case == "actual")
        headers["Content-Length"] = str(len(body.encode("utf-8")))
        reason = "OK" if status == 200 else "Forbidden"
        print_message(f"HTTP/1.1 {status} {reason}", headers, body)


if __name__ == "__main__":
    main()
