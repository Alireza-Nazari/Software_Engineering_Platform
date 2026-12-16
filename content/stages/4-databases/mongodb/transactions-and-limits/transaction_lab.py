"""Reservation lab for MongoDB 8.0 replica sets and PyMongo 4.15.3.

Uses and removes a uniquely named disposable database. Never targets an existing
application database. Set MONGODB_URI to a disposable replica set before running.
"""

import os
from typing import Any
from uuid import uuid4

from pymongo import MongoClient, ReadPreference
from pymongo.client_session import ClientSession
from pymongo.database import Database
from pymongo.read_concern import ReadConcern
from pymongo.write_concern import WriteConcern


class OutOfStock(Exception):
    pass


class InjectedFailure(Exception):
    pass


def reserve(
    db: Database[dict[str, Any]],
    request_id: str,
    sku: str,
    quantity: int,
    *,
    fail_after_debit: bool = False,
) -> str:
    if type(quantity) is not int or quantity <= 0:
        raise ValueError("quantity must be a positive integer")

    def work(session: ClientSession) -> str:
        previous = db.reservations.find_one({"_id": request_id}, session=session)
        if previous is not None:
            if (previous["sku"], previous["quantity"]) != (sku, quantity):
                raise ValueError("request ID reused with different input")
            return request_id
        changed = db.inventory.update_one(
            {"_id": sku, "available": {"$gte": quantity}},
            {"$inc": {"available": -quantity}},
            session=session,
        )
        if changed.matched_count != 1:
            raise OutOfStock(sku)
        if fail_after_debit:
            raise InjectedFailure("after debit")
        db.reservations.insert_one(
            {"_id": request_id, "sku": sku, "quantity": quantity},
            session=session,
        )
        return request_id

    with db.client.start_session() as session:
        return session.with_transaction(
            work,
            read_concern=ReadConcern("snapshot"),
            write_concern=WriteConcern("majority"),
            read_preference=ReadPreference.PRIMARY,
        )


def main() -> None:
    uri = os.environ.get("MONGODB_URI", "mongodb://localhost:27017/?replicaSet=rs0")
    with MongoClient[dict[str, Any]](uri, serverSelectionTimeoutMS=3000) as client:
        info = client.server_info()
        if info["versionArray"][:2] != [8, 0]:
            raise RuntimeError("This lab targets MongoDB 8.0.x")
        if "setName" not in client.admin.command("hello"):
            raise RuntimeError("Use a disposable replica set for this lab")
        db = client.get_database(
            "sea_txn_lab_" + uuid4().hex,
            write_concern=WriteConcern("majority"),
            read_concern=ReadConcern("majority"),
        )
        try:
            db.create_collection("inventory")
            db.create_collection("reservations")
            db.inventory.insert_one({"_id": "mug", "available": 3})

            def state(label: str, available: int, count: int) -> None:
                item = db.inventory.find_one({"_id": "mug"})
                assert item is not None
                actual = (item["available"], db.reservations.count_documents({}))
                assert actual == (available, count), (label, actual)
                reserved = sum(row["quantity"] for row in db.reservations.find({}))
                assert item["available"] + reserved == 3, "stock invariant broken"
                print(label, *actual)

            try:
                reserve(db, "invalid", "mug", 0)
            except ValueError:
                state("invalid", 3, 0)
            else:
                raise AssertionError("nonpositive quantity must be rejected")

            try:
                reserve(db, "failed", "mug", 2, fail_after_debit=True)
            except InjectedFailure:
                state("aborted", 3, 0)
            else:
                raise AssertionError("injected failure must escape the callback")

            result = reserve(db, "order-1", "mug", 2)
            assert result == "order-1"
            state("committed", 1, 1)
            assert db.reservations.find_one({"_id": "order-1"}) == {
                "_id": "order-1", "sku": "mug", "quantity": 2,
            }
            result = reserve(db, "order-1", "mug", 2)
            assert result == "order-1"
            state("replayed", 1, 1)
            try:
                reserve(db, "order-1", "mug", 1)
            except ValueError as error:
                assert str(error) == "request ID reused with different input"
                state("mismatched", 1, 1)
            else:
                raise AssertionError("changed request input must be rejected")

            try:
                reserve(db, "order-2", "mug", 2)
            except OutOfStock:
                state("rejected", 1, 1)
            else:
                raise AssertionError("insufficient stock must be rejected")
        finally:
            client.drop_database(db.name)


if __name__ == "__main__":
    main()
