"""Observe lazy execution and batching on a disposable MongoDB collection."""

import os
from typing import Any
from uuid import uuid4

from pymongo import MongoClient, monitoring


class ReadCommands(monitoring.CommandListener):
    def __init__(self) -> None:
        self.names: list[str] = []

    def started(self, event: monitoring.CommandStartedEvent) -> None:
        if event.command_name in {"find", "getMore"}:
            self.names.append(event.command_name)

    def succeeded(self, event: monitoring.CommandSucceededEvent) -> None:
        pass

    def failed(self, event: monitoring.CommandFailedEvent) -> None:
        pass


def main() -> None:
    trace = ReadCommands()
    uri = os.environ.get("MONGODB_URI", "mongodb://127.0.0.1:27017")
    client: MongoClient[dict[str, Any]] = MongoClient(
        uri, event_listeners=[trace], timeoutMS=5000
    )
    with client:
        client.admin.command("ping")
        books = client["sea_driver_lab"]["books_" + uuid4().hex]
        try:
            books.insert_many([{"_id": n, "stock": 1} for n in range(7)])
            with books.find({}).sort("_id", 1).batch_size(2).limit(5) as cursor:
                print("before iteration:", trace.names)
                print("ids:", [row["_id"] for row in cursor])
            print("read commands:", trace.names)
            with books.find({}).batch_size(2) as cursor:
                print("without limit:", sum(1 for _ in cursor))
        finally:
            books.drop()


if __name__ == "__main__":
    main()
