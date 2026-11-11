"""A response boundary for an in-memory product catalog; Python 3.13."""

import json

type Response = tuple[int, dict[str, str], bytes]


def get_product(product_id: int, request_id: str) -> Response:
    catalog = {7: {"id": 7, "name": "Mug"}}
    body: dict[str, object]
    if product_id in catalog:
        status = 200
        media_type = "application/json"
        body = {"data": catalog[product_id]}
    else:
        status = 404
        media_type = "application/problem+json"
        body = {
            "type": "about:blank",
            "title": "Not Found",
            "status": status,
            "detail": f"No product exists with id {product_id}.",
            "instance": f"urn:example:request:{request_id}",
        }
    content = json.dumps(body, separators=(",", ":")).encode("utf-8")
    headers = {
        "Content-Type": media_type,
        "Content-Length": str(len(content)),
    }
    return status, headers, content


if __name__ == "__main__":
    for product_id in (7, 9):
        status, headers, content = get_product(product_id, "42")
        print(status, headers["Content-Type"])
        print(content.decode("utf-8"))
