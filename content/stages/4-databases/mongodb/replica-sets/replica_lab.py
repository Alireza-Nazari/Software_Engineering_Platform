"""Disposable localhost integration lab for MongoDB 8.0 and PyMongo 4.15.x.

Run with Python 3.13 on macOS or Linux. Requires mongod on PATH and PyMongo
in the selected Python environment. No downloads or package installs occur.
Data and logs live in one temporary directory, removed after child shutdown.
Verified on macOS arm64 with Python 3.13.1, PyMongo 4.15.0, and MongoDB 8.0.17.
"""

from __future__ import annotations

from collections.abc import Callable
from contextlib import ExitStack
from pathlib import Path
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import time
from typing import Any


PORTS = (27117, 27118, 27119)
SET_NAME = "rsLesson"


def wait_for(check: Callable[[], bool], label: str, seconds: float = 60) -> None:
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        if check():
            return
        time.sleep(0.25)
    raise TimeoutError(f"Timed out waiting for {label}")


def interrupt(signum: int, frame: object) -> None:
    raise KeyboardInterrupt


def stop_children(children: list[subprocess.Popen[bytes]]) -> None:
    # Signal only processes this launcher created, never a name or port match.
    for child in children:
        if child.poll() is None:
            child.terminate()
    for child in children:
        try:
            child.wait(timeout=20)
        except subprocess.TimeoutExpired:
            child.kill()
            child.wait()


def main() -> None:
    mongod = shutil.which("mongod")
    if mongod is None:
        raise SystemExit("Live lab requires MongoDB Server 8.0 (mongod on PATH).")

    try:
        import pymongo
        from pymongo import MongoClient, ReadPreference
        from pymongo.errors import AutoReconnect, ConnectionFailure, WTimeoutError
        from pymongo.read_concern import ReadConcern
        from pymongo.write_concern import WriteConcern
    except ImportError as error:
        raise SystemExit("Live lab requires PyMongo 4.15.x in this Python environment.") from error

    if not pymongo.version.startswith("4.15."):
        raise SystemExit(f"This versioned lab targets PyMongo 4.15.x; found {pymongo.version}.")
    version = subprocess.run(
        [mongod, "--version"], check=True, capture_output=True, text=True, timeout=10
    ).stdout.splitlines()[0]
    if not version.startswith("db version v8.0."):
        raise SystemExit(f"This versioned lab targets MongoDB 8.0.x; found {version}.")

    # Check all ports before starting anything; never attach to an existing set.
    with ExitStack() as reservations:
        for port in PORTS:
            probe = reservations.enter_context(socket.socket())
            probe.bind(("127.0.0.1", port))

    signal.signal(signal.SIGTERM, interrupt)
    print(f"Python {sys.version.split()[0]}; PyMongo {pymongo.version}; {version}", flush=True)
    children: list[subprocess.Popen[bytes]] = []
    with tempfile.TemporaryDirectory(prefix="replica-lesson-") as temporary:
        scratch = Path(temporary)
        try:
            for port in PORTS:
                data = scratch / str(port)
                data.mkdir()
                children.append(subprocess.Popen(
                    [mongod, "--replSet", SET_NAME,
                     "--bind_ip", "127.0.0.1", "--nounixsocket", "--port", str(port),
                     "--dbpath", str(data), "--logpath", str(data / "mongod.log"),
                     "--oplogSize", "128", "--wiredTigerCacheSizeGB", "0.25"],
                    stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT,
                    start_new_session=True,
                ))

            with ExitStack() as clients:
                direct: list[MongoClient[dict[str, Any]]] = [clients.enter_context(MongoClient(
                    f"mongodb://localhost:{port}/?directConnection=true",
                    serverSelectionTimeoutMS=1000, connectTimeoutMS=1000,
                    socketTimeoutMS=15000,
                )) for port in PORTS]
                seed = direct[0]

                def all_listening() -> bool:
                    if any(child.poll() is not None for child in children):
                        raise RuntimeError("A lab mongod stopped during startup")
                    try:
                        return all(member.admin.command("ping")["ok"] == 1 for member in direct)
                    except ConnectionFailure:
                        return False

                wait_for(all_listening, "all three bootstrap members")
                seed.admin.command("replSetInitiate", {
                    "_id": SET_NAME,
                    "members": [
                        {"_id": number, "host": f"localhost:{port}"}
                        for number, port in enumerate(PORTS)
                    ],
                })

                def all_ready() -> bool:
                    if any(child.poll() is not None for child in children):
                        raise RuntimeError("A lab mongod stopped before the set became ready")
                    try:
                        members = seed.admin.command("replSetGetStatus")["members"]
                        states = sorted(member["stateStr"] for member in members)
                        return states == ["PRIMARY", "SECONDARY", "SECONDARY"]
                    except ConnectionFailure:
                        return False

                wait_for(all_ready, "one primary and two secondaries")
                print("members: one primary and two secondaries", flush=True)
                status = seed.admin.command("replSetGetStatus")
                assert status["majorityVoteCount"] == status["writeMajorityCount"] == 2
                print(
                    f"majorityVoteCount: {status['majorityVoteCount']}; "
                    f"writeMajorityCount: {status['writeMajorityCount']}", flush=True,
                )

                hosts = ",".join(f"localhost:{port}" for port in PORTS)
                client: MongoClient[dict[str, Any]] = clients.enter_context(MongoClient(
                    f"mongodb://{hosts}/?replicaSet={SET_NAME}",
                    serverSelectionTimeoutMS=3000, connectTimeoutMS=1000,
                    socketTimeoutMS=15000, retryWrites=True,
                ))
                client.admin.command("hello")
                orders = client.replica_lesson.get_collection(
                    "orders",
                    write_concern=WriteConcern(w="majority", j=True, wtimeout=10000),
                    read_concern=ReadConcern("majority"),
                )

                with client.start_session(causal_consistency=True) as session:
                    result = orders.update_one(
                        {"_id": "order-42"}, {"$set": {"status": "paid"}},
                        upsert=True, session=session,
                    )
                    assert result.acknowledged
                    secondary_orders = orders.with_options(
                        read_preference=ReadPreference.SECONDARY
                    )
                    observed = secondary_orders.find_one(
                        {"_id": "order-42"}, session=session, max_time_ms=10000
                    )
                    assert observed is not None and observed["status"] == "paid"
                    print("causal secondary read: paid", flush=True)

                previous_primary = client.admin.command("hello")["primary"]
                try:
                    client.admin.command({
                        "replSetStepDown": 60,
                        "secondaryCatchUpPeriodSecs": 10,
                    })
                except AutoReconnect:
                    # A dropped connection can accompany stepdown. Prove the result below.
                    pass

                def replacement_ready() -> bool:
                    try:
                        hello = client.admin.command("hello")
                        return bool(hello.get("isWritablePrimary")) and (
                            hello.get("primary") != previous_primary
                        )
                    except ConnectionFailure:
                        return False

                wait_for(replacement_ready, "a different primary", seconds=40)
                observed = orders.find_one({"_id": "order-42"}, max_time_ms=10000)
                assert observed is not None and observed["status"] == "paid"
                print("replacement primary read: paid", flush=True)

                # Stop a secondary, retaining two data voters and the current primary.
                current_primary = client.admin.command("hello")["primary"]
                stopped = next(
                    number for number, port in enumerate(PORTS)
                    if f"localhost:{port}" != current_primary
                )
                stop_children([children[stopped]])
                all_copies = orders.with_options(
                    write_concern=WriteConcern(w=3, j=True, wtimeout=1000)
                )
                try:
                    all_copies.update_one(
                        {"_id": "order-timeout"}, {"$set": {"status": "paid"}}, upsert=True
                    )
                except WTimeoutError:
                    print("three-copy acknowledgment: timed out", flush=True)
                else:
                    raise AssertionError("An unavailable member cannot acknowledge w=3")
                observed = orders.find_one({"_id": "order-timeout"}, max_time_ms=10000)
                assert observed is not None and observed["status"] == "paid"
                print("same order after timeout: paid", flush=True)
        except BaseException:
            # Print only this disposable lab's final log lines before removing its files.
            for log in sorted(scratch.glob("*/mongod.log")):
                print(f"\n{log.parent.name}: final log lines", file=sys.stderr)
                with log.open("rb") as stream:
                    stream.seek(max(0, log.stat().st_size - 4000))
                    print(stream.read().decode(errors="replace"), file=sys.stderr)
            raise
        finally:
            stop_children(children)
    print("cleanup: stopped lab members and removed temporary data", flush=True)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        raise SystemExit(130) from None
