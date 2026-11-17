"""An in-process HTTP export of public, synthetic orders."""

import csv
from collections.abc import Iterator
from io import StringIO

from starlette.applications import Starlette
from starlette.requests import Request
from starlette.responses import PlainTextResponse, Response, StreamingResponse
from starlette.routing import Route
from starlette.testclient import TestClient


def csv_body(count: int) -> Iterator[bytes]:
    with StringIO(newline="") as buffer:
        writer = csv.writer(buffer, lineterminator="\r\n")
        writer.writerow(["order_id", "customer", "amount_cents"])
        yield buffer.getvalue().encode("utf-8")
        for number in range(1, count + 1):
            buffer.seek(0)
            buffer.truncate(0)
            writer.writerow([f"{number:04d}", "ACME, Inc.", number * 1250])
            yield buffer.getvalue().encode("utf-8")


def orders(request: Request) -> Response:
    try:
        count = int(request.query_params.get("count", "2"))
    except ValueError:
        return PlainTextResponse("count must be an integer", status_code=422)
    if not 0 <= count <= 10_000:
        return PlainTextResponse("count must be between 0 and 10000", status_code=422)
    return StreamingResponse(
        csv_body(count),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="orders.csv"',
            "Cache-Control": "no-store",
        },
    )


app = Starlette(routes=[Route("/orders.csv", orders)])


def main() -> None:
    with TestClient(app) as client:
        response = client.get("/orders.csv?count=2")
        print(response.status_code)
        print(response.headers["content-type"])
        print(response.headers["content-disposition"])
        print(list(csv.reader(StringIO(response.text, newline=""))))
        print("invalid:", client.get("/orders.csv?count=-1").status_code)


if __name__ == "__main__":
    main()
