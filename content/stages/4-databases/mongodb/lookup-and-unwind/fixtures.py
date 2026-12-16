"""Tiny, disposable MongoDB fixtures for the lesson's terminal examples.

Requires Python 3.13, PyMongo 4.10.1, and a MongoDB 8.0 test server.
Each run owns a new database and removes it when the context exits.
"""

from collections.abc import Iterator
from contextlib import contextmanager
import os
from typing import Any
from uuid import uuid4

from bson.json_util import dumps
from pymongo import MongoClient
from pymongo.database import Database

Document = dict[str, Any]


def customer_lookup() -> Document:
    return {"$lookup": {
        "from": "customers",
        "localField": "customerId",
        "foreignField": "_id",
        "as": "customer",
    }}


def show(rows: object) -> None:
    """Use stable key formatting; pipelines must explicitly sort their rows."""
    print(dumps(rows, sort_keys=True, indent=2))


@contextmanager
def sample_database() -> Iterator[Database[Document]]:
    uri = os.environ.get("MONGODB_URI", "mongodb://127.0.0.1:27017")
    with MongoClient[Document](uri, serverSelectionTimeoutMS=2000) as client:
        client.admin.command("ping")
        name = "sea_lookup_" + uuid4().hex
        database = client[name]
        try:
            database.customers.insert_many([
                {"_id": "c1", "name": "Mina"},
                {"_id": "c2", "name": "Luis"},
            ])
            database.orders.insert_many([
                {"_id": "o1", "customerId": "c1", "status": "paid", "lines": [
                    {"sku": "pencil", "qty": 2, "unitCents": 300},
                    {"sku": "notebook", "qty": 1, "unitCents": 500},
                ]},
                {"_id": "o2", "customerId": "c99", "status": "paid", "lines": [
                    {"sku": "pen", "qty": 1, "unitCents": 200},
                ]},
                {"_id": "o3", "customerId": "c2", "status": "paid", "lines": []},
                {"_id": "o4", "customerId": "c1", "status": "draft", "lines": [
                    {"sku": "notebook", "qty": 3, "unitCents": 500},
                ]},
            ])
            database.inventory.insert_many([
                {"_id": "i1", "sku": "pencil", "warehouse": "A", "inStock": 5},
                {"_id": "i2", "sku": "pencil", "warehouse": "B", "inStock": 2},
                {"_id": "i3", "sku": "pencil", "warehouse": "C", "inStock": 1},
                {"_id": "i4", "sku": "notebook", "warehouse": "A", "inStock": 4},
            ])
            yield database
        finally:
            client.drop_database(name)
