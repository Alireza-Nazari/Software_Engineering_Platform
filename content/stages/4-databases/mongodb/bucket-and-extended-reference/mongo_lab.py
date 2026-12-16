"""Disposable MongoDB 8.0 / PyMongo 4.x lab; run against localhost only.

Requires a running MongoDB server and the pymongo package.
Only this run's uniquely named collections are removed on exit.
"""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
from typing import Any
from uuid import uuid4

from bson import BSON
from pymongo import MongoClient, version as driver_version
from pymongo.collection import Collection
from pymongo.errors import DuplicateKeyError

CAPACITY = 2


def append_reading(
    buckets: Collection[dict[str, Any]], sensor: str, sequence: int, value: int
) -> bool:
    """Use a stable per-sensor sequence; return False for a replay.

    Event identities and values must not change across retries. The bounds keep
    this lab's event records small. This is count-based, not time-based routing.
    """
    if not isinstance(sensor, str) or not sensor.isascii() or not sensor.isalnum() or len(sensor) > 16:
        raise ValueError("sensor must be 1 to 16 ASCII letters or digits")
    if type(sequence) is not int or type(value) is not int:
        raise ValueError("sequence and value must be integers, not booleans")
    if not 0 <= sequence < 1_000_000 or not -100 <= value <= 100:
        raise ValueError("sequence or value outside lab bounds")
    number = sequence // CAPACITY
    identity = f"{sensor}:{number}"
    try:
        buckets.update_one(
            {"_id": identity},
            {"$setOnInsert": {"sensor_id": sensor, "bucket_no": number,
                              "count": 0, "total": 0, "readings": []}},
            upsert=True,
        )
    except DuplicateKeyError:
        # A concurrent initializer can win the insert of the same bucket.
        pass
    result = buckets.update_one(
        {"_id": identity, "count": {"$lt": CAPACITY},
         "readings.sequence": {"$ne": sequence}},
        {"$push": {"readings": {"sequence": sequence, "value": value}},
         "$inc": {"count": 1, "total": value}},
    )
    if result.matched_count:
        return True
    stored = buckets.find_one({"_id": identity, "readings.sequence": sequence})
    if stored is not None:
        original = next(item for item in stored["readings"] if item["sequence"] == sequence)
        if original["value"] != value:
            raise ValueError("event identity reused with a different value")
        return False
    # With this routing, a full bucket contains all its possible sequence IDs.
    raise RuntimeError("bucket missing or inconsistent; inspect before retrying")


def plan_stages(node: dict[str, Any]) -> list[str]:
    """Keep the stage tree from explain, without version-specific metadata."""
    stages = [node["stage"]] if "stage" in node else []
    for value in node.values():
        if isinstance(value, dict):
            stages.extend(plan_stages(value))
        elif isinstance(value, list):
            for child in value:
                if isinstance(child, dict):
                    stages.extend(plan_stages(child))
    return stages


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=27017, help="local MongoDB port (default: 27017)")
    args = parser.parse_args()
    client: MongoClient[dict[str, Any]] = MongoClient(
        "127.0.0.1", args.port, serverSelectionTimeoutMS=3000
    )
    suffix = uuid4().hex
    database = client["sea_bucket_lab"]
    buckets = database[f"buckets_{suffix}"]
    customers = database[f"customers_{suffix}"]
    orders = database[f"orders_{suffix}"]
    connected = False
    try:
        client.admin.command("ping")
        connected = True
        print("MongoDB:", client.server_info()["version"], "PyMongo:", driver_version)
        buckets.create_index([("sensor_id", 1), ("bucket_no", 1)], unique=True)
        for sequence, value in enumerate([18, 19, 20]):
            assert append_reading(buckets, "F1", sequence, value)
        assert not append_reading(buckets, "F1", 0, 18)
        try:
            append_reading(buckets, "F1", 0, 99)
        except ValueError:
            pass
        else:
            raise AssertionError("conflicting replay accepted")
        documents = list(buckets.find({"sensor_id": "F1"}).sort("bucket_no", 1))
        assert [doc["count"] for doc in documents] == [2, 1]
        assert [doc["total"] for doc in documents] == [37, 20]
        for doc in documents:
            assert doc["count"] == len(doc["readings"]) <= CAPACITY
            assert doc["total"] == sum(item["value"] for item in doc["readings"])
            size = len(BSON.encode(doc))
            assert size < 64 * 1024  # Conservative budget for this fixed-shape lab.
            print(doc["_id"], doc["count"], doc["total"], "bytes:", size)

        plan = buckets.find({"sensor_id": "F1"}).sort("bucket_no", 1).limit(2).explain()
        winning = plan["queryPlanner"]["winningPlan"]
        print("Winning plan stages (may vary):", " > ".join(plan_stages(winning.get("queryPlan", winning))))

        # Two writers deliver each of six stable events twice, including rollover.
        with ThreadPoolExecutor(max_workers=2) as workers:
            accepted = list(workers.map(
                lambda seq: append_reading(buckets, "F2", seq, seq + 10),
                [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5],
            ))
        assert sum(accepted) == 6
        concurrent = list(buckets.find({"sensor_id": "F2"}).sort("bucket_no", 1))
        assert len(concurrent) == 3
        assert sorted(item["sequence"] for doc in concurrent for item in doc["readings"]) == list(range(6))
        assert [doc["total"] for doc in concurrent] == [21, 25, 29]
        assert all(doc["count"] == len(doc["readings"]) == CAPACITY for doc in concurrent)
        print("Concurrent deliveries: 6 accepted, 6 replays; counts:", [doc["count"] for doc in concurrent])
        print("Conflicting replay: rejected; stored summaries unchanged")

        customers.insert_one({"_id": "C7", "name": "Mina", "version": 1})
        orders.insert_one({"_id": "O1", "customer_id": "C7",
                           "customer_display_name": "Mina", "customer_version": 1,
                           "name_at_order": "Mina"})
        orders.create_index([("customer_id", 1), ("customer_version", 1)])
        for version, name in [(2, "M. Shah"), (3, "Mina Shah")]:
            renamed = customers.update_one(
                {"_id": "C7", "version": version - 1},
                {"$set": {"name": name, "version": version}},
            )
            assert renamed.modified_count == 1
        fresh = orders.update_many(
            {"customer_id": "C7", "customer_version": {"$lt": 3}},
            {"$set": {"customer_display_name": "Mina Shah", "customer_version": 3}},
        )
        stale = orders.update_many(
            {"customer_id": "C7", "customer_version": {"$lt": 2}},
            {"$set": {"customer_display_name": "M. Shah", "customer_version": 2}},
        )
        assert (fresh.modified_count, stale.modified_count) == (1, 0)
        display = orders.find_one({"_id": "O1"}, {"_id": 0, "customer_display_name": 1,
                                                    "customer_version": 1, "name_at_order": 1})
        assert display is not None
        assert display == {"customer_display_name": "Mina Shah", "customer_version": 3,
                           "name_at_order": "Mina"}
        print("Order-only read:", display["customer_display_name"], display["customer_version"])
        print("Receipt name:", display["name_at_order"])

        # A creator read version 1 before the rename but inserted after the worker ran.
        orders.insert_one({"_id": "O2", "customer_id": "C7",
                           "customer_display_name": "Mina", "customer_version": 1,
                           "name_at_order": "Mina"})
        source = customers.find_one({"_id": "C7"})
        assert source is not None
        repaired = orders.update_many(
            {"customer_id": source["_id"], "customer_version": {"$lt": source["version"]}},
            {"$set": {"customer_display_name": source["name"],
                      "customer_version": source["version"]}},
        )
        assert repaired.modified_count == 1
        assert orders.count_documents({"customer_version": 3, "customer_display_name": "Mina Shah",
                                       "name_at_order": "Mina"}) == 2
        print("Repair pass: 1 late-created copy refreshed; receipts preserved")
        print("Bucket and reference assertions passed")
    finally:
        try:
            if connected:
                for collection in (buckets, customers, orders):
                    collection.drop()
        finally:
            client.close()


if __name__ == "__main__":
    main()
