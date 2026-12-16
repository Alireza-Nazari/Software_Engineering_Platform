"""Native lab checked on MongoDB 8.0.17 and PyMongo 4.10.1.

Run from this directory: python3 -B mongo_lab.py all
Uses a uniquely named collection in sea_aggregation_lab and drops it on exit.
Does not start a server or install dependencies.
"""

import argparse
from contextlib import contextmanager
from copy import deepcopy
import json
from typing import Any, Iterator
from uuid import uuid4

from pymongo import MongoClient
from pymongo.collection import Collection
from pymongo.errors import OperationFailure

from report import ORDERS, line_pipeline, minimal_pipeline, reference_report, report_pipeline


@contextmanager
def seeded_orders() -> Iterator[Collection[dict[str, Any]]]:
    with MongoClient[dict[str, Any]]("mongodb://127.0.0.1:27017", serverSelectionTimeoutMS=3000) as client:
        database = client["sea_aggregation_lab"]
        name = "orders_" + uuid4().hex
        orders = database.create_collection(name)
        try:
            orders.insert_many([dict(order) for order in ORDERS])
            yield orders
        finally:
            orders.drop()


def rows(orders: Collection[dict[str, Any]], pipeline: list[dict[str, Any]]) -> list[dict[str, Any]]:
    with orders.aggregate(pipeline, maxTimeMS=3000, allowDiskUse=False) as cursor:
        return list(cursor)


def emit(label: str, result: object) -> None:
    print(label + ": " + json.dumps(result, sort_keys=True, default=str))


def minimal() -> None:
    with seeded_orders() as orders:
        result = rows(orders, minimal_pipeline())
        assert result == [
            {"customer": "Ada", "qty": 2}, {"customer": "Ben", "qty": 1},
            {"customer": "Ada", "qty": 1}, {"customer": "Cy", "qty": 3},
        ]
        emit("minimal", result)


def intermediate() -> None:
    with seeded_orders() as orders:
        result = rows(orders, line_pipeline())
        assert [row["lineCents"] for row in result] == [1000, 1500, 700, 1500]
        emit("intermediate", result)


def projection_rules() -> None:
    with seeded_orders() as orders:
        first = {"$match": {"_id": 1}}
        flags = rows(orders, [first, {"$project": {"_id": 0, "customer": 1, "marker": 1}}])
        constant = rows(orders, [first, {"$project": {
            "_id": 0, "customer": 1, "marker": {"$literal": 1},
        }}])
        assert flags == [{"customer": "Ada"}]
        assert constant == [{"customer": "Ada", "marker": 1}]
        excluded = rows(orders, [first, {"$project": {"status": 0}}])
        assert excluded == [{key: value for key, value in ORDERS[0].items() if key != "status"}]
        try:
            rows(orders, [first, {"$project": {"customer": 1, "status": 0}}])
        except OperationFailure as error:
            assert error.code == 31254, error
        else:
            raise AssertionError("MongoDB accepted a mixed inclusion/exclusion projection")
        emit("projection-flags", flags)
        emit("projection-constant", constant)
        emit("mixed-projection-rejected", True)


def advanced() -> None:
    with seeded_orders() as orders:
        pipeline = report_pipeline("shop-a")
        result = rows(orders, pipeline)
        assert result == reference_report(ORDERS, "shop-a")
        alternative = deepcopy(pipeline)
        alternative.pop(1)
        alternative[1]["$group"]["revenueCents"] = {"$sum": {"$multiply": ["$qty", "$unitCents"]}}
        assert rows(orders, alternative) == result
        assert rows(orders, report_pipeline("missing")) == []
        assert rows(orders, report_pipeline("shop-b")) == reference_report(ORDERS, "shop-b")
        for minimum in (1500, 1700, 1701):
            assert rows(orders, report_pipeline("shop-a", minimum)) == reference_report(ORDERS, "shop-a", minimum)
        global_total = rows(orders, [pipeline[0], pipeline[1], {"$group": {"_id": None, "total": {"$sum": "$lineCents"}}}])
        assert global_total == [{"_id": None, "total": 4700}]
        empty_total = rows(orders, [
            {"$match": {"tenant": "missing"}},
            {"$group": {"_id": None, "total": {"$sum": 1}}},
        ])
        assert empty_total == []
        # A missing group-key field combines all selected inputs under null.
        missing_key = rows(orders, [pipeline[0], {
            "$group": {"_id": "$absentCustomer", "orderCount": {"$sum": 1}},
        }])
        assert missing_key == [{"_id": None, "orderCount": 4}]
        # Once grouping removes status, a paid-status predicate matches no summaries.
        assert rows(orders, pipeline[:3] + [{"$match": {"status": "paid"}}]) == []
        units = rows(orders, [pipeline[0], {
            "$group": {"_id": None, "orderCount": {"$sum": 1}, "unitCount": {"$sum": "$qty"}},
        }])
        assert units == [{"_id": None, "orderCount": 4, "unitCount": 7}]
        assert list(orders.find().sort("_id", 1)) == ORDERS
        emit("advanced", result)
        emit("global", global_total)


def real_world() -> None:
    with seeded_orders() as orders:
        pipeline = report_pipeline("shop-a", 1600)
        result = rows(orders, pipeline)
        assert result == [{"customer": "Ada", "revenueCents": 1700, "orderCount": 2}]
        emit("real-world", result)


def debugging() -> None:
    with seeded_orders() as orders:
        broken = report_pipeline("shop-a")
        broken[1]["$project"]["lineCents"] = "unitCents"
        bad = rows(orders, broken)
        assert bad == [
            {"customer": "Ada", "revenueCents": 0, "orderCount": 2},
            {"customer": "Ben", "revenueCents": 0, "orderCount": 1},
            {"customer": "Cy", "revenueCents": 0, "orderCount": 1},
        ]
        emit("broken", bad)
        for length in (1, 2):
            # Add ordering solely to make the diagnostic print reproducible.
            emit("prefix-" + str(length), rows(orders, broken[:length] + [{"$sort": {"_id": 1}}]))
        fixed = rows(orders, report_pipeline("shop-a"))
        assert fixed == reference_report(ORDERS, "shop-a")
        emit("fixed", fixed)


def stage_names(node: Any) -> set[str]:
    """Collect stage names from a winning query-plan tree, not rejected plans."""
    names: set[str] = set()
    if isinstance(node, dict):
        if isinstance(node.get("stage"), str):
            names.add(node["stage"])
        for value in node.values():
            names.update(stage_names(value))
    elif isinstance(node, list):
        for value in node:
            names.update(stage_names(value))
    return names


def explain() -> None:
    with seeded_orders() as orders:
        orders.create_index([("tenant", 1), ("status", 1)])
        plan = orders.database.command({
            "explain": {"aggregate": orders.name, "pipeline": report_pipeline("shop-a"),
                        "cursor": {}, "allowDiskUse": False, "maxTimeMS": 3000},
            "verbosity": "executionStats",
        })
        # MongoDB can put grouping inside the cursor's winning query plan.
        stages = plan.get("stages", [])
        cursor = next((stage["$cursor"] for stage in stages if "$cursor" in stage), plan)
        stats = cursor["executionStats"]
        winning = cursor["queryPlanner"]["winningPlan"]
        returned = stages[-1]["nReturned"] if stages else stats["nReturned"]
        emit("explain summary (plan may vary)", {
            "winningStages": sorted(stage_names(winning.get("queryPlan", winning))),
            "remainingStages": [key for stage in stages for key in stage if key.startswith("$") and key != "$cursor"],
            "totalDocsExamined": stats["totalDocsExamined"],
            "totalKeysExamined": stats["totalKeysExamined"],
            "resultRows": returned,
        })


def main() -> None:
    actions = {"minimal": minimal, "intermediate": intermediate, "projection-rules": projection_rules, "advanced": advanced,
               "real-world": real_world, "debugging": debugging, "explain": explain}
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=[*actions, "all"])
    mode = parser.parse_args().mode
    if mode == "all":
        for name, action in actions.items():
            if name != "explain":
                action()
    else:
        actions[mode]()


if __name__ == "__main__":
    main()
