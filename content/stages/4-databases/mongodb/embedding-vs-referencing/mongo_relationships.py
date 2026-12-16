"""A disposable MongoDB 8.0 / PyMongo 4.10.1 relationship laboratory.

Run with Python 3.13 and PyMongo installed. MONGODB_URI may override localhost.
Only this run's uniquely named collections are removed on exit.
"""

import os
from typing import Any
from uuid import uuid4

from pymongo import MongoClient


def main() -> None:
    uri = os.environ.get("MONGODB_URI", "mongodb://127.0.0.1:27017")
    client: MongoClient[dict[str, Any]] = MongoClient(
        uri, serverSelectionTimeoutMS=3000
    )
    database = client["se_academy_lab"]
    suffix = uuid4().hex
    created: list[str] = []
    try:
        client.admin.command("ping")
        customers = database.create_collection(f"customers_{suffix}")
        created.append(customers.name)
        orders = database.create_collection(f"orders_{suffix}")
        created.append(orders.name)
        events = database.create_collection(f"events_{suffix}")
        created.append(events.name)
        customers.insert_one({"_id": 7, "name": "Mina", "city": "Portland"})
        orders.insert_one({
            "_id": 101,
            "customer_id": 7,
            "status": "draft",
            "shipping_address": {"city": "Portland"},
            "lines": [{"sku": "MUG", "quantity": 2, "unit_price_cents": 1200}],
        })

        order = orders.find_one({"_id": 101})
        assert order is not None
        customer = customers.find_one({"_id": order["customer_id"]})
        assert customer is not None
        assert customer["name"] == "Mina"
        print("Resolved customer:", customer["name"])

        customers.update_one({"_id": 7}, {"$set": {"city": "Seattle"}})
        current = customers.find_one({"_id": 7})
        assert current is not None and current["city"] == "Seattle"
        stored = orders.find_one({"_id": 101})
        assert stored is not None
        assert stored["shipping_address"]["city"] == "Portland"
        print("Stored address after profile edit:", stored["shipping_address"]["city"])

        # A draft address can be finalized together with confirmation.
        first = orders.update_one(
            {"_id": 101, "status": "draft"},
            {"$set": {"status": "confirmed", "shipping_address.city": "Seattle"}},
        )
        stale = orders.update_one(
            {"_id": 101, "status": "draft"},
            {"$set": {"status": "confirmed", "shipping_address.city": "Boston"}},
        )
        assert (first.matched_count, stale.matched_count) == (1, 0)
        confirmed = orders.find_one({"_id": 101})
        assert confirmed is not None
        assert confirmed["status"] == "confirmed"
        assert confirmed["shipping_address"]["city"] == "Seattle"
        print("First and stale matches:", first.matched_count, stale.matched_count)

        # Match the customer filter and the deterministic page order.
        orders.create_index([("customer_id", 1), ("_id", 1)])
        page = list(orders.find({"customer_id": 7}).sort("_id", 1).limit(20))
        ids = sorted({item["customer_id"] for item in page})
        by_id = {item["_id"]: item for item in customers.find({"_id": {"$in": ids}})}
        assert len(page) == 1
        names = [by_id.get(item["customer_id"], {}).get("name", "profile unavailable")
                 for item in page]
        assert names == ["Mina"]
        print("Batch customer names:", names)

        before_events = orders.find_one({"_id": 101})
        events.create_index([("order_id", 1), ("_id", 1)])
        for event_id, kind in [(1, "packed"), (2, "shipped"), (3, "delivered")]:
            events.insert_one({"_id": event_id, "order_id": 101, "kind": kind})
        first_page = list(events.find({"order_id": 101}).sort("_id", 1).limit(2))
        next_page = list(events.find({
            "order_id": 101, "_id": {"$gt": first_page[-1]["_id"]},
        }).sort("_id", 1).limit(2))
        assert [event["_id"] for event in first_page] == [1, 2]
        assert [event["_id"] for event in next_page] == [3]
        assert orders.find_one({"_id": 101}) == before_events
        print("Event pages:", [event["kind"] for event in first_page],
              [event["kind"] for event in next_page])
        print("Order unchanged by events:", True)

        customers.delete_one({"_id": 7})
        by_id = {item["_id"]: item for item in customers.find({"_id": {"$in": ids}})}
        names = [by_id.get(item["customer_id"], {}).get("name", "profile unavailable")
                 for item in page]
        assert names == ["profile unavailable"]
        print("Batch after deletion:", names)
        missing = customers.find_one({"_id": 7})
        assert missing is None
        label = "profile unavailable" if missing is None else missing["name"]
        print("Profile label after deletion:", label)
        surviving = orders.find_one({"_id": 101})
        assert surviving is not None
        assert surviving["customer_id"] == 7
        print("Order survives missing customer:", surviving["_id"] == 101)
    finally:
        try:
            for name in created:
                database.drop_collection(name)
        finally:
            client.close()


if __name__ == "__main__":
    main()
