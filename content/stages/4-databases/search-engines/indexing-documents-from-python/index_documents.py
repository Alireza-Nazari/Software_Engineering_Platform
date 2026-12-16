"""Index a tiny catalog into a new, dedicated Elasticsearch or OpenSearch index."""

import argparse
import os
import re
from collections.abc import Iterator
from typing import Any, TypedDict
from urllib.parse import urlsplit


class Product(TypedDict):
    sku: str
    title: str
    stock: int


def products() -> Iterator[Product]:
    yield {"sku": "p1", "title": "Blue mug", "stock": 4}
    yield {"sku": "p2", "title": "Red bowl", "stock": 7}
    yield {"sku": "p3", "title": "Tea pot", "stock": 2}


def actions(index: str) -> Iterator[dict[str, Any]]:
    for product in products():
        yield {
            "_op_type": "index",
            "_index": index,
            "_id": product["sku"],
            "_source": product,
        }


def make_client(engine: str) -> tuple[Any, Any]:
    # Any is confined to the two libraries' different API interfaces.
    url = os.environ["SEARCH_URL"]
    parsed = urlsplit(url)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username:
        raise ValueError("SEARCH_URL must be HTTPS without embedded credentials")
    auth = (os.environ["SEARCH_USER"], os.environ["SEARCH_PASSWORD"])
    ca_file = os.environ["SEARCH_CA_CERT"]
    if engine == "elasticsearch":
        from elasticsearch import Elasticsearch
        from elasticsearch.helpers import streaming_bulk

        return Elasticsearch(
            url, basic_auth=auth, ca_certs=ca_file, verify_certs=True,
            request_timeout=10, max_retries=0, retry_on_timeout=False,
        ), streaming_bulk

    from opensearchpy import OpenSearch
    from opensearchpy.helpers import streaming_bulk as os_streaming_bulk

    return OpenSearch(
        hosts=[url], http_auth=auth, ca_certs=ca_file, verify_certs=True,
        use_ssl=True, timeout=10, max_retries=0, retry_on_timeout=False,
    ), os_streaming_bulk


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("engine", choices=["elasticsearch", "opensearch"])
    engine = parser.parse_args().engine
    required = ("SEARCH_URL", "SEARCH_CA_CERT", "SEARCH_USER", "SEARCH_PASSWORD", "SEARCH_INDEX")
    missing = [name for name in required if not os.environ.get(name)]
    if missing:
        parser.error("set environment variables: " + ", ".join(missing))
    index = os.environ["SEARCH_INDEX"]
    if not re.fullmatch(r"sea-python-[a-z0-9-]+", index):
        raise ValueError("SEARCH_INDEX must start with sea-python-")
    mappings = {
        "dynamic": "strict",
        "properties": {
            "sku": {"type": "keyword"},
            "title": {"type": "text"},
            "stock": {"type": "integer", "coerce": False},
        },
    }
    client, streaming_bulk = make_client(engine)
    try:
        # Creation deliberately fails if this index already exists.
        first = next(products())
        if engine == "elasticsearch":
            client.indices.create(index=index, mappings=mappings)
            client.index(index=index, id=first["sku"], document=first)
        else:
            client.indices.create(index=index, body={"mappings": mappings})
            client.index(index=index, id=first["sku"], body=first)
        saved = client.get(index=index, id=first["sku"])
        if saved["_source"] != first:
            raise RuntimeError("Retrieved document differs from the submitted product")
        print("single get:", saved["_id"], saved["_source"]["title"])

        succeeded = failed = 0
        for ok, item in streaming_bulk(
            client, actions(index), chunk_size=100,
            max_chunk_bytes=1024 * 1024, raise_on_error=False,
            raise_on_exception=True, max_retries=2,
            initial_backoff=1, max_backoff=4, refresh="wait_for",
        ):
            operation, detail = next(iter(item.items()))
            if ok:
                succeeded += 1
            else:
                failed += 1
                print("failed:", operation, detail["_id"], detail["status"],
                      detail.get("error", {}).get("type", "unknown"))
        print("bulk:", succeeded, "succeeded;", failed, "failed")
        if failed:
            raise SystemExit(1)
        count = client.count(index=index)
        if count["_shards"]["failed"] != 0:
            raise RuntimeError("Count is incomplete because a shard failed")
        if count["count"] != 3:
            raise RuntimeError("Expected three searchable documents")
        print("searchable documents:", count["count"])
    finally:
        client.close()


if __name__ == "__main__":
    main()
