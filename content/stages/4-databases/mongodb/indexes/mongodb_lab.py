"""MongoDB 8.0 index experiments; requires CPython 3.13 and PyMongo 4.x.

Run against an existing disposable local server. Every invocation creates one
uniquely named collection and drops only that collection in a finally block.
No database files or dependencies are written into the lesson directory.
"""

from __future__ import annotations

import argparse
import json
from collections.abc import Iterator
from contextlib import contextmanager
from secrets import token_hex
from typing import Any

from pymongo import MongoClient
from pymongo.collection import Collection
from pymongo.errors import OperationFailure


def products() -> list[dict[str, Any]]:
    return [
        {"_id": 1, "sku": "P1", "tenant": "acme", "category": "book",
         "price": 10, "tags": ["paper", "sale", "sale"], "ratings": [3, 9], "stock": 1},
        {"_id": 2, "sku": "P2", "tenant": "acme", "category": "book",
         "price": 20, "tags": ["paper"], "ratings": [6, 8], "stock": 1},
        {"_id": 3, "sku": "P3", "tenant": "acme", "category": "toy",
         "price": 15, "tags": ["gift", "sale"], "ratings": [], "stock": 1},
        {"_id": 4, "sku": "P4", "tenant": "beta", "category": "book",
         "price": 5, "tags": ["paper"], "ratings": [], "stock": 1},
        {"_id": 5, "sku": "P5", "tenant": "acme", "category": "book",
         "price": 30, "tags": ["gift"], "ratings": [], "stock": 1},
        {"_id": 6, "sku": "P6", "tenant": "beta", "category": "toy",
         "price": 8, "tags": ["gift"], "ratings": [], "stock": 1},
    ]


def emit(label: str, value: Any) -> None:
    print(label + ": " + json.dumps(value, sort_keys=True))


def explain(
    collection: Collection[dict[str, Any]],
    query: dict[str, Any],
    hint: str | dict[str, int] | None = None,
    sort: dict[str, int] | None = None,
    projection: dict[str, int] | None = None,
) -> dict[str, Any]:
    command: dict[str, Any] = {"find": collection.name, "filter": query}
    if hint is not None:
        command["hint"] = hint
    if sort is not None:
        command["sort"] = sort
    if projection is not None:
        command["projection"] = projection
    return collection.database.command("explain", command, verbosity="executionStats")


def summary(plan: dict[str, Any]) -> dict[str, Any]:
    stats = plan["executionStats"]
    winner = plan["queryPlanner"]["winningPlan"]
    tree = winner.get("queryPlan", winner)
    stages: set[str] = set()
    indexes: set[str] = set()
    multikey: list[bool] = []

    def walk(node: Any) -> None:
        if isinstance(node, dict):
            if isinstance(node.get("stage"), str):
                stages.add(node["stage"])
            if isinstance(node.get("indexName"), str):
                indexes.add(node["indexName"])
            if isinstance(node.get("isMultiKey"), bool):
                multikey.append(node["isMultiKey"])
            for value in node.values():
                walk(value)
        elif isinstance(node, list):
            for value in node:
                walk(value)

    walk(tree)
    return {
        "nReturned": stats["nReturned"],
        "totalKeysExamined": stats["totalKeysExamined"],
        "totalDocsExamined": stats["totalDocsExamined"],
        "stages": sorted(stages),
        "indexes": sorted(indexes),
        "isMultiKey": any(multikey),
    }


def single(collection: Collection[dict[str, Any]]) -> None:
    query = {"sku": "P2"}
    emit("collection scan", summary(explain(collection, query, {"$natural": 1})))
    collection.create_index([("sku", 1)], name="sku_asc")
    result = list(collection.find(query, {"_id": 0, "sku": 1, "price": 1}))
    assert result == [{"sku": "P2", "price": 20}]
    for hint in ({"$natural": 1}, "sku_asc"):
        assert list(collection.find(query, {"_id": 0, "sku": 1, "price": 1})
                    .hint(hint)) == result
    emit("result", result)
    emit("forced index", summary(explain(collection, query, "sku_asc")))
    emit("planner choice", summary(explain(collection, query)))


def compound(collection: Collection[dict[str, Any]]) -> None:
    keys = [("tenant", 1), ("category", 1), ("price", 1), ("sku", 1)]
    collection.create_index(keys, name="catalog_order")
    query = {"tenant": "acme", "category": "book", "price": {"$gte": 15}}
    sort = {"price": 1, "sku": 1}
    projection = {"_id": 0, "sku": 1, "price": 1}
    result = list(collection.find(query, projection).sort(list(sort.items())))
    assert result == [{"sku": "P2", "price": 20}, {"sku": "P5", "price": 30}]
    emit("result", result)
    covered = summary(explain(collection, query, "catalog_order", sort, projection))
    assert covered["nReturned"] == 2
    assert covered["totalDocsExamined"] == 0
    assert "SORT" not in covered["stages"]
    emit("covered query", covered)
    with_id = summary(explain(
        collection, query, "catalog_order", sort, {"sku": 1, "price": 1}
    ))
    assert with_id["nReturned"] == 2
    assert with_id["totalDocsExamined"] == 2
    emit("with id", with_id)
    emit("missing tenant prefix", summary(explain(
        collection, {"category": "book"}, "catalog_order", {"price": 1}
    )))


def multikey(collection: Collection[dict[str, Any]]) -> None:
    collection.create_index([("tenant", 1), ("tags", 1)], name="tenant_tags")
    query = {"tenant": "acme", "tags": {"$in": ["paper", "sale"]}}
    result = sorted(row["sku"] for row in collection.find(query).hint("tenant_tags"))
    assert result == ["P1", "P2", "P3"]
    emit("matching products once each", result)
    emit("multikey plan", summary(explain(collection, query, "tenant_tags")))
    collection.create_index([("ratings", 1)], name="ratings_asc")
    loose = {"ratings": {"$gt": 5, "$lt": 7}}
    same = {"ratings": {"$elemMatch": {"$gt": 5, "$lt": 7}}}
    loose_ids = sorted(row["sku"] for row in collection.find(loose))
    same_ids = sorted(row["sku"] for row in collection.find(same))
    assert loose_ids == ["P1", "P2"]
    assert same_ids == ["P2"]
    emit("possibly different elements", loose_ids)
    emit("same element", same_ids)
    try:
        collection.insert_one({"_id": 7, "tenant": ["acme"], "tags": ["sale"]})
    except OperationFailure as error:
        assert error.code == 171  # CannotIndexParallelArrays, not an unrelated failure.
        emit("parallel arrays rejected", error.code)
    else:
        raise AssertionError("Expected the two independent arrays to be rejected")
    assert collection.count_documents({"_id": 7}) == 0


def debug(collection: Collection[dict[str, Any]]) -> None:
    collection.create_index([("tenant", 1)], name="tenant_only")
    collection.create_index([("price", 1)], name="price_only")
    collection.create_index([("sku", 1)], name="sku_only")
    query = {"tenant": "acme"}
    sort = {"price": 1, "sku": 1}
    separate = summary(explain(collection, query, sort=sort))
    assert "SORT" in separate["stages"]
    emit("separate indexes", separate)
    before = summary(explain(collection, query, "tenant_only", sort))
    assert "SORT" in before["stages"]
    emit("before", before)
    collection.create_index(
        [("tenant", 1), ("price", 1), ("sku", 1)], name="tenant_price_sku"
    )
    after = summary(explain(collection, query, "tenant_price_sku", sort))
    assert "SORT" not in after["stages"]
    assert before["nReturned"] == after["nReturned"] == 4
    expected = ["P1", "P3", "P2", "P5"]
    for hint in ("tenant_only", "tenant_price_sku"):
        actual = [row["sku"] for row in collection.find(query)
                  .sort(list(sort.items())).hint(hint)]
        assert actual == expected
    emit("same ordered products", expected)
    emit("after", after)
    emit("without hint", summary(explain(collection, query, sort=sort)))


def bounds(collection: Collection[dict[str, Any]]) -> None:
    collection.create_index([("ratings", 1)], name="ratings_asc")
    queries: dict[str, dict[str, Any]] = {
        "different elements": {"ratings": {"$gt": 5, "$lt": 7}},
        "same element": {"ratings": {"$elemMatch": {"$gt": 5, "$lt": 7}}},
    }
    for label, query in queries.items():
        plan = explain(collection, query, "ratings_asc")
        winner = plan["queryPlanner"]["winningPlan"]
        stage = winner.get("queryPlan", winner)
        # These single-index plans have one chain ending at IXSCAN.
        while stage["stage"] != "IXSCAN":
            stage = stage["inputStage"]
        emit(label + " bounds", stage["indexBounds"])
        emit(label + " work", summary(plan))


def practice(collection: Collection[dict[str, Any]]) -> None:
    collection.create_index([("sku", 1)], name="sku_asc")
    emit("index names", sorted(index["name"] for index in collection.list_indexes()))
    a_read = collection.find_one({"sku": "P1"})
    b_read = collection.find_one({"sku": "P1"})
    assert a_read is not None and b_read is not None
    emit("both clients read stock", [a_read["stock"], b_read["stock"]])
    # A controlled interleaving: the second write rechecks the stock condition.
    first = collection.update_one({"_id": a_read["_id"], "stock": 1}, {"$inc": {"stock": -1}})
    second = collection.update_one({"_id": b_read["_id"], "stock": 1}, {"$inc": {"stock": -1}})
    assert (first.matched_count, second.matched_count) == (1, 0)
    assert collection.count_documents({"_id": 1, "stock": 0}) == 1
    emit("matched counts", [first.matched_count, second.matched_count])
    collection.drop_index("sku_asc")
    emit("after dropping named index", sorted(
        index["name"] for index in collection.list_indexes()
    ))


@contextmanager
def lab_collection(port: int = 27018) -> Iterator[Collection[dict[str, Any]]]:
    """Seed a private collection and clean it up even when an experiment fails."""
    client: MongoClient[dict[str, Any]] = MongoClient(
        f"mongodb://127.0.0.1:{port}/?directConnection=true",
        serverSelectionTimeoutMS=3000,
    )
    try:
        database = client["se_academy_indexes_lab"]
        # Create explicitly so an unlikely name collision never reuses a collection.
        collection = database.create_collection("products_" + token_hex(8))
        try:
            collection.insert_many(products())
            yield collection
        finally:
            collection.drop()
    finally:
        client.close()


def main() -> None:
    scenarios = {"single": single, "compound": compound, "multikey": multikey,
                 "debug": debug, "practice": practice, "bounds": bounds}
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scenario", choices=sorted(scenarios))
    parser.add_argument("--port", type=int, default=27018,
                        help="Port of an existing disposable local MongoDB server")
    args = parser.parse_args()
    with lab_collection(args.port) as collection:
        emit("server version", collection.database.client.server_info()["version"])
        scenarios[args.scenario](collection)


if __name__ == "__main__":
    main()
