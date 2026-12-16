"""Check mappings against a disposable, already running local search engine.

Requires Elasticsearch 8.19.x or OpenSearch 2.19.x with unauthenticated HTTP
at http://127.0.0.1:9200. Does not install or start an engine. Creates one
uniquely named index and deletes only that index on completion.
"""

import argparse
import json
import sys
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from uuid import uuid4


BASE_URL = "http://127.0.0.1:9200"


def request(method: str, path: str, body: dict[str, Any] | None = None) -> tuple[int, dict[str, Any]]:
    payload = None if body is None else json.dumps(body).encode("utf-8")
    req = Request(
        BASE_URL + path,
        data=payload,
        headers={"Content-Type": "application/json"},
        method=method,
    )
    try:
        with urlopen(req, timeout=15) as response:
            return response.status, json.loads(response.read())
    except HTTPError as error:
        return error.code, json.loads(error.read())


def success(method: str, path: str, body: dict[str, Any] | None = None) -> dict[str, Any]:
    status, result = request(method, path, body)
    if not 200 <= status < 300:
        raise RuntimeError(f"{method} {path}: HTTP {status}: {result}")
    return result


def error_types(value: object) -> set[str]:
    """Include nested causes, since engines may wrap the original error."""
    found: set[str] = set()
    if isinstance(value, dict):
        if isinstance(value.get("type"), str):
            found.add(value["type"])
        for child in value.values():
            found.update(error_types(child))
    elif isinstance(value, list):
        for child in value:
            found.update(error_types(child))
    return found


def expect_rejection(method: str, path: str, body: dict[str, Any], cause: str) -> None:
    status, result = request(method, path, body)
    assert status == 400 and cause in error_types(result.get("error")), (status, result)


def count_term(index: str, field: str, value: str) -> int:
    result = success("POST", index + "/_count", {"query": {"term": {field: value}}})
    count: int = result["count"]
    return count


def main() -> None:
    argparse.ArgumentParser(description=__doc__).parse_args()
    try:
        info = success("GET", "/")
    except URLError as error:
        if isinstance(error.reason, ConnectionRefusedError):
            sys.exit(f"Live checks not run: no engine is listening at {BASE_URL}.")
        raise
    version = str(info["version"]["number"])
    opensearch = info["version"].get("distribution") == "opensearch"
    expected = "2.19." if opensearch else "8.19."
    if not version.startswith(expected):
        sys.exit(f"Live checks not run: expected {expected}x, received {version}.")
    print("Engine:", "OpenSearch" if opensearch else "Elasticsearch", version)
    index = "/sea-mappings-" + uuid4().hex
    body = {
        "settings": {"number_of_shards": 1, "number_of_replicas": 0},
        "mappings": {
            "dynamic": "strict",
            "properties": {
                "sku": {"type": "keyword"},
                "title": {
                    "type": "text",
                    "analyzer": "standard",
                    "fields": {"raw": {"type": "keyword"}},
                },
                "brand": {"type": "keyword"},
                "price_cents": {"type": "long"},
                "released_at": {"type": "date"},
                "in_stock": {"type": "boolean"},
                "tags": {"type": "keyword"},
                "short_label": {"type": "keyword", "ignore_above": 8},
            },
        },
    }
    created = False
    try:
        success("PUT", index, body)
        created = True
        mapping = success("GET", index + "/_mapping")[index[1:]]["mappings"]
        assert mapping["dynamic"] == "strict"
        assert mapping["properties"]["title"]["fields"]["raw"]["type"] == "keyword"
        print("Mapping: text title, keyword title.raw, strict unknown fields")

        for doc_id, title in (("1", "Red Trail Shoe"), ("2", "Red City Shoe")):
            success("PUT", index + "/_doc/" + doc_id, {
                "sku": "00" + doc_id,
                "title": title,
                "brand": "Blue Harbor",
                "price_cents": 7900,
                "released_at": "2025-01-15",
                "in_stock": True,
                "tags": ["outdoor", "sale"],
            })
        success("POST", index + "/_refresh")

        analysis = success("POST", index + "/_analyze", {
            "field": "title", "text": "Red Trail Shoe",
        })
        tokens = [token["token"] for token in analysis["tokens"]]
        assert tokens == ["red", "trail", "shoe"]
        print("Title tokens:", tokens)

        cases = [
            ("Words in title", {"match": {"title": "red"}}, 2),
            ("Whole value against text", {"term": {"title": "Red Trail Shoe"}}, 0),
            ("Whole value against keyword", {"term": {"title.raw": "Red Trail Shoe"}}, 1),
            ("Changed case against keyword", {"term": {"title.raw": "red trail shoe"}}, 0),
            ("One tag within an array", {"term": {"tags": "outdoor"}}, 2),
        ]
        for label, query, expected_count in cases:
            count = success("POST", index + "/_count", {"query": query})["count"]
            assert count == expected_count, (label, count)
            print(f"{label}: {count}")

        result = success("POST", index + "/_search", {
            "size": 0,
            "aggs": {"brands": {"terms": {"field": "brand"}}},
        })
        buckets = result["aggregations"]["brands"]["buckets"]
        assert [(bucket["key"], bucket["doc_count"]) for bucket in buckets] == [("Blue Harbor", 2)]
        print("Brand group:", buckets[0]["key"], buckets[0]["doc_count"])

        expect_rejection("POST", index + "/_search", {
            "sort": [{"title": "asc"}],
        }, "illegal_argument_exception")
        result = success("POST", index + "/_search", {"sort": [{"title.raw": "asc"}]})
        titles = [hit["_source"]["title"] for hit in result["hits"]["hits"]]
        assert titles == ["Red City Shoe", "Red Trail Shoe"]
        print("Whole-title sort:", titles)

        expect_rejection("PUT", index + "/_doc/bad", {
            "title": "Typo", "colour": "red",
        }, "strict_dynamic_mapping_exception")
        print("Unknown field rejected for strict mapping")
        success("PUT", index + "/_doc/no-sku", {"title": "Missing SKU"})
        stored = success("GET", index + "/_doc/no-sku")["_source"]
        assert "sku" not in stored
        print("Strict mapping accepted a document without sku")
        expect_rejection("PUT", index + "/_mapping", {
            "properties": {"title": {"type": "keyword"}},
        }, "illegal_argument_exception")
        print("Existing type change rejected")

        for length in (8, 9):
            success("PUT", index + f"/_doc/limit-{length}", {"short_label": "x" * length})
        success("POST", index + "/_refresh")
        boundary_counts = [count_term(index, "short_label", "x" * length) for length in (8, 9)]
        assert boundary_counts == [1, 0]
        assert success("GET", index + "/_doc/limit-9")["_source"]["short_label"] == "x" * 9
        print("ignore_above 8, lengths 8 and 9:", boundary_counts, "; source retained")

        success("PUT", index + "/_mapping", {"properties": {
            "brand": {"type": "keyword", "fields": {"raw": {"type": "keyword"}}},
        }})
        success("POST", index + "/_refresh")
        before = count_term(index, "brand.raw", "Blue Harbor")
        assert before == 0
        for doc_id in ("1", "2"):
            # This disposable lab has no concurrent writers; re-submit the stored body.
            source = success("GET", index + "/_doc/" + doc_id)["_source"]
            assert "brand.raw" not in source
            success("PUT", index + "/_doc/" + doc_id, source)
        success("POST", index + "/_refresh")
        after = count_term(index, "brand.raw", "Blue Harbor")
        assert after == 2
        print("New brand.raw matches before and after backfill:", before, after)
    finally:
        if created:
            success("DELETE", index)
            print("Temporary index removed")
    print("All live mapping checks passed")


if __name__ == "__main__":
    main()
