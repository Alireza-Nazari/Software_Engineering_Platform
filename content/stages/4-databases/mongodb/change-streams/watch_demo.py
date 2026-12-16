"""Finite MongoDB 8.0 / PyMongo 4.15.5 change-stream exercise.

Run with --state-dir pointing to temporary storage outside the lesson folder.
Uses a unique disposable collection, then drops only that collection.
"""

import argparse
import os
from pathlib import Path
import time
from typing import Any
import uuid

from bson import json_util
from pymongo import MongoClient
from pymongo.change_stream import ChangeStream
from pymongo.write_concern import WriteConcern


def receive(stream: ChangeStream[dict[str, Any]]) -> dict[str, Any]:
    deadline = time.monotonic() + 15
    while stream.alive and time.monotonic() < deadline:
        event = stream.try_next()
        if event is not None:
            return event
        time.sleep(0.05)
    raise TimeoutError("No event arrived within the demonstration's deadline")


def report(event: dict[str, Any], expected: str) -> None:
    if event["operationType"] != expected:
        raise AssertionError(f"Expected {expected}; received {event['operationType']}")
    if event["documentKey"]["_id"] != "order-17":
        raise AssertionError("Received a change for another order")
    if expected == "delete":
        if "fullDocument" in event:
            raise AssertionError("A delete should not include fullDocument")
        status = "(no fullDocument)"
    else:
        status = event["fullDocument"]["status"]
        expected_status = {"insert": "pending", "update": "paid", "replace": "shipped"}
        if status != expected_status[expected]:
            raise AssertionError(f"Unexpected document status: {status}")
    print(event["operationType"], event["documentKey"]["_id"], status)
    if expected == "update":
        fields = event["updateDescription"]["updatedFields"]
        if fields != {"status": "paid"}:
            raise AssertionError(f"Unexpected changed fields: {fields}")
        print("updated fields:", fields)
        removed = event["updateDescription"]["removedFields"]
        if removed != []:
            raise AssertionError(f"Unexpected removed fields: {removed}")
        print("removed fields:", removed)


def save_checkpoint(path: Path, namespace: str, token: dict[str, Any]) -> None:
    state = {"namespace": namespace, "token": token}
    pending = path.with_suffix(".pending")
    with pending.open("w", encoding="utf-8") as handle:
        handle.write(json_util.dumps(state, json_options=json_util.CANONICAL_JSON_OPTIONS))
        handle.flush()
        os.fsync(handle.fileno())
    os.replace(pending, path)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--state-dir", type=Path, required=True)
    args = parser.parse_args()
    if not args.state_dir.is_dir():
        parser.error("--state-dir must name an existing temporary directory")
    checkpoint_path = args.state_dir / f"checkpoint_{uuid.uuid4().hex}.json"
    uri = os.environ.get("MONGODB_URI", "mongodb://127.0.0.1:27017/?replicaSet=rs0")
    pipeline = [{"$match": {"operationType": {"$in": ["insert", "update", "replace", "delete"]}}}]

    with MongoClient[dict[str, Any]](
        uri, serverSelectionTimeoutMS=5000, socketTimeoutMS=10000
    ) as client:
        hello = client.admin.command("hello")
        if not hello.get("setName") and hello.get("msg") != "isdbgrid":
            raise RuntimeError("Change streams need a replica set or sharded cluster, not a standalone server")
        db = client.get_database(
            "change_stream_lesson", write_concern=WriteConcern(w="majority", wtimeout=5000)
        )
        orders = db.create_collection(f"orders_{uuid.uuid4().hex}")
        try:
            # Opening the cursor precedes the first write.
            with orders.watch(
                pipeline, full_document="updateLookup", max_await_time_ms=500
            ) as stream:
                # Extra unchanged data keeps this small edit represented as an update.
                orders.insert_one({"_id": "order-17", "status": "pending", "padding": "x" * 100})
                event = receive(stream)
                report(event, "insert")
                save_checkpoint(checkpoint_path, orders.full_name, event["_id"])

            # A change made while disconnected must still be observed on resume.
            orders.update_one({"_id": "order-17"}, {"$set": {"status": "paid"}})
            saved = json_util.loads(checkpoint_path.read_text(encoding="utf-8"))
            if saved["namespace"] != orders.full_name:
                raise ValueError("Checkpoint belongs to another namespace")
            if saved["token"] != event["_id"]:
                raise AssertionError("The checkpoint did not preserve the complete token")
            print("checkpoint restored:", saved["token"] == event["_id"])
            with orders.watch(
                pipeline,
                resume_after=saved["token"],
                full_document="updateLookup",
                max_await_time_ms=500,
            ) as stream:
                report(receive(stream), "update")
                orders.replace_one({"_id": "order-17"}, {"_id": "order-17", "status": "shipped"})
                report(receive(stream), "replace")
                orders.delete_one({"_id": "order-17"})
                report(receive(stream), "delete")
        finally:
            orders.drop()


if __name__ == "__main__":
    main()
