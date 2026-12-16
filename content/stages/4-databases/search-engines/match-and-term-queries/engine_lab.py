"""Check match, multi_match, and term on an existing disposable search engine.

Targets the common REST API documented for Elasticsearch 8.19 / OpenSearch 3.0.
Creates one unique index and deletes only that index, including on test failure.
No third-party packages, local files, server startup, or API billing are involved.
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import ssl
from typing import Any, cast
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
from uuid import uuid4


DOCUMENTS = {
    "1": {"title": "Red travel mug", "description": "Insulated steel cup", "sku": "RM-01"},
    "2": {"title": "Blue travel mug", "description": "Red silicone lid", "sku": "BM-02"},
    "3": {"title": "Red ceramic bowl", "description": "Wide serving dish", "sku": "RB-03"},
}

MAPPING: dict[str, object] = {
    "settings": {"number_of_shards": 1, "number_of_replicas": 0, "refresh_interval": "-1"},
    "mappings": {
        "properties": {
            "title": {
                "type": "text",
                "analyzer": "standard",
                "fields": {"raw": {"type": "keyword"}},
            },
            "description": {"type": "text", "analyzer": "standard"},
            "sku": {"type": "keyword"},
        }
    },
}

CASES: list[tuple[str, dict[str, object], list[str]]] = [
    ("title OR", {"match": {"title": "RED MUG"}}, ["1", "2", "3"]),
    ("title AND", {"match": {"title": {"query": "RED MUG", "operator": "and"}}}, ["1"]),
    ("exact SKU", {"term": {"sku": {"value": "RM-01"}}}, ["1"]),
    ("different SKU case", {"term": {"sku": {"value": "rm-01"}}}, []),
    ("sentence as title term", {"term": {"title": {"value": "Red travel mug"}}}, []),
    ("one title term", {"term": {"title": {"value": "red"}}}, ["1", "3"]),
    ("whole title keyword", {"term": {"title.raw": {"value": "Red travel mug"}}}, ["1"]),
    (
        "multi_match OR",
        {"multi_match": {
            "query": "red mug", "fields": ["title^2", "description"],
            "type": "best_fields", "operator": "or",
        }},
        ["1", "2", "3"],
    ),
    (
        "multi_match AND",
        {"multi_match": {
            "query": "red mug", "fields": ["title^2", "description"],
            "type": "best_fields", "operator": "and",
        }},
        ["1"],
    ),
]


class Engine:
    def __init__(self, base_url: str, ca_file: str | None) -> None:
        parsed = urlsplit(base_url)
        if parsed.scheme not in {"http", "https"} or not parsed.hostname:
            raise ValueError("Use an http or https engine URL")
        if parsed.username or parsed.password or parsed.query or parsed.fragment:
            raise ValueError("Use a plain endpoint URL; credentials belong in environment variables")
        self.base_url = base_url.rstrip("/")
        self.context = ssl.create_default_context(cafile=ca_file)
        self.headers = {"Content-Type": "application/json"}
        username = os.environ.get("SEARCH_USER")
        password = os.environ.get("SEARCH_PASSWORD")
        if (username is None) != (password is None):
            raise ValueError("Set both SEARCH_USER and SEARCH_PASSWORD, or neither")
        if username is not None and password is not None:
            if parsed.scheme != "https" and parsed.hostname not in {"localhost", "127.0.0.1", "::1"}:
                raise ValueError("Use HTTPS for credentials beyond localhost")
            encoded = base64.b64encode(f"{username}:{password}".encode()).decode("ascii")
            self.headers["Authorization"] = f"Basic {encoded}"

    def request(self, method: str, path: str, body: object = None) -> dict[str, Any]:
        payload = None if body is None else json.dumps(body).encode("utf-8")
        request = Request(self.base_url + path, data=payload, headers=self.headers, method=method)
        with urlopen(request, context=self.context, timeout=15) as response:
            decoded: object = json.load(response)
        if not isinstance(decoded, dict):
            raise ValueError("Expected a JSON response object")
        return cast(dict[str, Any], decoded)


def run_lab(engine: Engine) -> None:
    info = engine.request("GET", "/")
    print("Engine version:", info["version"]["number"])
    index = "sea-match-term-" + uuid4().hex
    created = False
    try:
        engine.request("PUT", f"/{index}", MAPPING)
        created = True
        for doc_id, document in DOCUMENTS.items():
            engine.request("PUT", f"/{index}/_doc/{doc_id}", document)
        refreshed = engine.request("POST", f"/{index}/_refresh")
        assert refreshed["_shards"]["failed"] == 0, refreshed

        mapping = engine.request("GET", f"/{index}/_mapping")
        print("Mapping:", json.dumps(mapping[index]["mappings"]["properties"], sort_keys=True))
        analysis = engine.request("POST", f"/{index}/_analyze", {"field": "title", "text": "RED MUG"})
        tokens = [token["token"] for token in analysis["tokens"]]
        print("Title analysis:", tokens)
        assert tokens == ["red", "mug"], tokens

        for label, query, expected in CASES:
            body = {"size": 10, "track_total_hits": True, "_source": ["title", "sku"], "query": query}
            print(label + " request:", json.dumps(body, sort_keys=True))
            result = engine.request("POST", f"/{index}/_search", body)
            assert result["timed_out"] is False, "Search timed out"
            assert result["_shards"]["failed"] == 0, result["_shards"]
            actual = sorted(hit["_id"] for hit in result["hits"]["hits"])
            assert actual == expected, f"{label}: expected {expected}, got {actual}"
            total = result["hits"]["total"]
            assert total["relation"] == "eq" and total["value"] == len(expected), total
            print(label + " IDs:", actual)
        print(f"PASS: analysis and {len(CASES)} searches")
    finally:
        if created:
            try:
                engine.request("DELETE", f"/{index}")
                print("Deleted the temporary lesson index")
            except Exception:
                print("Cleanup failed; remove this specific index when the engine is reachable:", index)
                raise


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", required=True, help="Existing disposable engine endpoint")
    parser.add_argument("--ca-file", help="Trusted CA certificate for a secured local engine")
    args = parser.parse_args()
    try:
        run_lab(Engine(args.url, args.ca_file))
    except (URLError, ValueError, AssertionError) as error:
        raise SystemExit(f"Engine lab did not complete: {error}") from error


if __name__ == "__main__":
    main()
