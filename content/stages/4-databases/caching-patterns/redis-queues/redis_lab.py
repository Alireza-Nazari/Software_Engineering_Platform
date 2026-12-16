"""Run tiny Redis list experiments on an isolated Unix socket.

Run with an existing scratch directory and fifo, blocking, recovery, or pitfalls.
Requires redis-server and redis-cli 8.10.3 on PATH; no Python packages.
The caller supplies and later removes one scratch directory.
"""

import argparse
import json
from pathlib import Path
import subprocess
import time

READY = "lesson:{jobs}:ready"
PROCESSING = "lesson:{jobs}:processing"


def command(socket: Path, *args: str) -> object:
    result = subprocess.run(
        ["redis-cli", "-s", str(socket), "--json", *args],
        check=True, capture_output=True, text=True, timeout=5,
    )
    reply: object = json.loads(result.stdout)
    return reply


def show(socket: Path, *args: str) -> object:
    reply = command(socket, *args)
    print(f"{' '.join(args)} -> {json.dumps(reply)}")
    return reply


def fifo(socket: Path) -> None:
    show(socket, "RPUSH", READY, "A", "B")
    show(socket, "BLPOP", READY, "1")
    show(socket, "BLPOP", READY, "1")
    show(socket, "LLEN", READY)


def blocking(socket: Path) -> None:
    show(socket, "BLPOP", READY, "0.05")
    # A separate connection waits while this connection can still send commands.
    waiter = subprocess.Popen(
        ["redis-cli", "-s", str(socket), "--json", "BLPOP", READY, "3"],
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
    )
    try:
        for _ in range(100):
            info = subprocess.run(
                ["redis-cli", "-s", str(socket), "--raw", "INFO", "clients"],
                check=True, capture_output=True, text=True, timeout=5,
            ).stdout
            if "blocked_clients:1" in info.splitlines():
                break
            time.sleep(0.01)
        else:
            raise RuntimeError("Waiting client did not block")
        print(next(line for line in info.splitlines() if line.startswith("blocked_clients:")))
        show(socket, "PING")
        show(socket, "RPUSH", READY, "A")
        out, err = waiter.communicate(timeout=5)
        if waiter.returncode != 0:
            raise RuntimeError(err)
        print(f"waiting BLPOP -> {json.dumps(json.loads(out))}")
    finally:
        if waiter.poll() is None:
            waiter.terminate()
            waiter.communicate(timeout=5)


def recovery(socket: Path) -> None:
    show(socket, "RPUSH", READY, "A")
    show(socket, "BLMOVE", READY, PROCESSING, "LEFT", "RIGHT", "1")
    print("Simulated crash before storing A; no worker is active.")
    show(socket, "LLEN", READY)
    show(socket, "LLEN", PROCESSING)
    show(socket, "LRANGE", PROCESSING, "0", "9")
    # Manual recovery is safe here because the only worker is stopped.
    show(socket, "LMOVE", PROCESSING, READY, "LEFT", "RIGHT")
    job = show(socket, "BLMOVE", READY, PROCESSING, "LEFT", "RIGHT", "1")
    assert isinstance(job, str)
    # This local result illustrates ordering, not storage that survives a restart.
    reports = {job: "report ready"}
    print(f"Stored report: {reports[job]}")
    show(socket, "LREM", PROCESSING, "1", job)
    show(socket, "LLEN", PROCESSING)
    show(socket, "LREM", PROCESSING, "1", job)


def pitfalls(socket: Path) -> None:
    # Each numbered case starts after the preceding case emptied the lists.
    print("1. Same-end removal reverses order")
    show(socket, "RPUSH", READY, "A", "B")
    show(socket, "RPOP", READY)
    show(socket, "RPOP", READY)
    print("2. Empty polling repeatedly returns nothing")
    show(socket, "LPOP", READY)
    show(socket, "LPOP", READY)
    print("3. Crash between pop and push loses the claim")
    show(socket, "RPUSH", READY, "A")
    show(socket, "LPOP", READY)
    # Simulate the worker stopping before it can push A into processing.
    show(socket, "LLEN", READY)
    show(socket, "LLEN", PROCESSING)
    print("4. Acknowledgment before work erases recovery evidence")
    show(socket, "RPUSH", READY, "A")
    show(socket, "BLMOVE", READY, PROCESSING, "LEFT", "RIGHT", "1")
    show(socket, "LREM", PROCESSING, "1", "A")
    print("Simulated crash before storing A.")
    show(socket, "LLEN", PROCESSING)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scratch", type=Path)
    parser.add_argument("scenario", choices=["fifo", "blocking", "recovery", "pitfalls"])
    args = parser.parse_args()
    scratch = args.scratch.resolve()
    if not scratch.is_dir():
        parser.error("scratch must be an existing temporary directory")
    socket = scratch / "queue.sock"
    if socket.exists():
        parser.error("queue.sock already exists; choose an unused directory")
    with (scratch / "redis.log").open("w") as log:
        server = subprocess.Popen(
            ["redis-server", "--port", "0", "--unixsocket", str(socket),
             "--unixsocketperm", "700", "--save", "", "--appendonly", "no",
             "--maxmemory", "16mb", "--maxmemory-policy", "noeviction",
             "--dir", str(scratch)],
            stdout=log, stderr=subprocess.STDOUT,
        )
        try:
            for _ in range(100):
                if server.poll() is not None:
                    raise RuntimeError(f"Redis exited; read {scratch / 'redis.log'}")
                if socket.exists():
                    try:
                        if command(socket, "PING") == "PONG":
                            break
                    except (subprocess.CalledProcessError, json.JSONDecodeError):
                        pass
                time.sleep(0.02)
            else:
                raise RuntimeError("Redis did not become ready")
            scenarios = {"fifo": fifo, "blocking": blocking,
                         "recovery": recovery, "pitfalls": pitfalls}
            scenarios[args.scenario](socket)
        finally:
            if server.poll() is None:
                server.terminate()
                try:
                    server.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    server.kill()
                    server.wait(timeout=5)


if __name__ == "__main__":
    main()
