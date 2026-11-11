from email.parser import BytesHeaderParser
from io import BytesIO, StringIO
from wsgiref.handlers import SimpleHandler
from wsgiref.types import StartResponse, WSGIEnvironment
from wsgiref.util import setup_testing_defaults
from wsgiref.validate import validator


def app(environ: WSGIEnvironment, start_response: StartResponse) -> list[bytes]:
    method = environ["REQUEST_METHOD"]
    headers = [("Content-Type", "application/json"), ("Cache-Control", "no-store")]
    if environ["PATH_INFO"] != "/tasks/7":
        status, body = "404 Not Found", b'{"error":"not_found"}'
    elif method not in ("GET", "HEAD"):
        status, body = "405 Method Not Allowed", b'{"error":"method_not_allowed"}'
        headers.append(("Allow", "GET, HEAD"))
    else:
        status, body = "200 OK", b'{"id":7}'
    headers.append(("Content-Length", str(len(body))))
    start_response(status, headers)
    return [b"" if method == "HEAD" else body]


def check_response(method: str, path: str, expected: int) -> None:
    environ: WSGIEnvironment = {
        "REQUEST_METHOD": method, "PATH_INFO": path,
        "SCRIPT_NAME": "", "QUERY_STRING": "",
    }
    setup_testing_defaults(environ)
    output, errors = BytesIO(), StringIO()
    handler = SimpleHandler(BytesIO(), output, errors, environ, multithread=False)
    handler.run(validator(app))
    assert errors.getvalue() == "", errors.getvalue()
    head, body = output.getvalue().split(b"\r\n\r\n", 1)
    status_line, fields = head.split(b"\r\n", 1)
    headers = BytesHeaderParser().parsebytes(fields + b"\r\n\r\n")
    code = int(status_line.split()[1])
    assert code == expected
    assert headers["Content-Type"] == "application/json"
    assert headers["Cache-Control"] == "no-store"
    if method == "HEAD":
        assert body == b""
        assert int(headers["Content-Length"]) == len(b'{"id":7}')
    else:
        assert int(headers["Content-Length"]) == len(body)
    if code == 405:
        assert headers["Allow"] == "GET, HEAD"
    print(method, path, code, f"declared={headers['Content-Length']}", f"sent={len(body)}")


for method, path, expected in [
    ("GET", "/tasks/7", 200),
    ("HEAD", "/tasks/7", 200),
    ("POST", "/tasks/7", 405),
    ("GET", "/tasks/99", 404),
]:
    check_response(method, path, expected)
