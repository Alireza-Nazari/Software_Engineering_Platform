"""Run an isolated lease lab using Python 3.13 and Redis 8.10.3.

Pass --scratch DIR to reuse an existing temporary directory. Otherwise
the lab creates and removes its own temporary directory. No TCP port is opened.
"""

import argparse
from pathlib import Path
import secrets
import subprocess
import tempfile
import time


RELEASE = """
if redis.call('GET', KEYS[1]) ~= ARGV[1] then
    return 0
end
return redis.call('DEL', KEYS[1])
"""

RENEW = """
if redis.call('GET', KEYS[1]) ~= ARGV[1] then
    return 0
end
return redis.call('PEXPIRE', KEYS[1], ARGV[2])
"""

# Both keys live on the same Redis server; this guards only the cache write.
PUBLISH = """
if redis.call('GET', KEYS[1]) ~= ARGV[1] then
    return 0
end
redis.call('SET', KEYS[2], ARGV[2], 'PX', 60000)
redis.call('DEL', KEYS[1])
return 1
"""


def run_lab(scratch: Path, inspect: bool = False) -> None:
    sock = scratch / "redis.sock"
    if sock.exists():
        raise ValueError("Use a scratch directory without an existing Redis socket")
    server = subprocess.Popen(
        [
            "redis-server", "--port", "0", "--unixsocket", str(sock),
            "--unixsocketperm", "700", "--save", "", "--appendonly", "no",
            "--dir", str(scratch), "--logfile", str(scratch / "redis.log"),
            "--maxmemory", "16mb", "--maxmemory-policy", "noeviction",
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    def command(*args: str) -> str:
        return subprocess.check_output(
            ["redis-cli", "-s", str(sock), "--raw", "-e", *args],
            text=True, timeout=3, stderr=subprocess.STDOUT,
        ).strip()

    def show(label: str, actual: str | bool, expected: str | bool) -> None:
        if actual != expected:
            raise RuntimeError(f"{label}: expected {expected!r}, got {actual!r}")
        print(f"{label}: {actual}")

    try:
        deadline = time.monotonic() + 3
        while not sock.exists():
            if server.poll() is not None or time.monotonic() >= deadline:
                raise RuntimeError(f"Redis did not start; inspect {scratch / 'redis.log'}")
            time.sleep(0.01)
        assert command("PING") == "PONG"

        lock, cache = "lock:{report:42}", "cache:{report:42}"
        if inspect:
            # Stop between the two commands as a crashed client would.
            assert command("SETNX", lock, "attempt-1") == "1"
            show("Separate SETNX leaves PTTL", command("PTTL", lock), "-1")
            assert command("DEL", lock) == "1"
            assert command("SET", lock, "attempt-2", "NX", "PX", "60000") == "OK"
            show("Atomic SET has positive PTTL", int(command("PTTL", lock)) > 0, True)
            assert command("PEXPIRE", lock, "0") == "1"
            show("After forced handoff PTTL", command("PTTL", lock), "-2")

            # The same worker name cannot distinguish successive attempts.
            assert command("SET", lock, "worker-A", "NX", "PX", "60000") == "OK"
            assert command("PEXPIRE", lock, "0") == "1"
            assert command("SET", lock, "worker-A", "NX", "PX", "60000") == "OK"
            show("Reused token lets old release delete new lease",
                 command("EVAL", RELEASE, "1", lock, "worker-A"), "1")

            # Discard a successful reply to model missing evidence at the caller.
            command("SET", lock, "attempt-3", "NX", "PX", "60000")
            show("Discarded reply can hide a grant", command("EXISTS", lock), "1")
            show("Unknown attempt cleanup", command("EVAL", RELEASE, "1", lock, "attempt-3"), "1")

            assert command("SET", lock, "attempt-4", "NX", "PX", "60000") == "OK"
            show("Wrong owner unguarded renewal", command("PEXPIRE", lock, "120000"), "1")
            show("Wrong owner guarded renewal",
                 command("EVAL", RENEW, "1", lock, "attempt-3", "60000"), "0")
            show("Current owner guarded renewal",
                 command("EVAL", RENEW, "1", lock, "attempt-4", "60000"), "1")
            show("DELEX wrong owner", command("DELEX", lock, "IFEQ", "attempt-3"), "0")
            show("DELEX current owner", command("DELEX", lock, "IFEQ", "attempt-4"), "1")
            try:
                command("EVAL", "redis.call('SET', KEYS[1], 'before-error'); "
                        "return redis.call('INCR', KEYS[1])", "1", "lab:error")
            except subprocess.CalledProcessError:
                show("Script error keeps earlier write", command("GET", "lab:error"), "before-error")
            else:
                raise RuntimeError("Expected INCR on a non-integer to fail")
            return

        token_a, token_b = secrets.token_hex(20), secrets.token_hex(20)
        show("A acquired", command("SET", lock, token_a, "NX", "PX", "60000") == "OK", True)
        show("B acquired", command("SET", lock, token_b, "NX", "PX", "60000") == "OK", False)
        show("B release", command("EVAL", RELEASE, "1", lock, token_b), "0")
        show("A still owns", command("GET", lock) == token_a, True)
        show("A release", command("EVAL", RELEASE, "1", lock, token_a), "1")

        # Force the expiry boundary without timing-dependent sleeps.
        token_a, token_b = secrets.token_hex(20), secrets.token_hex(20)
        assert command("SET", lock, token_a, "NX", "PX", "60000") == "OK"
        assert command("PEXPIRE", lock, "0") == "1"
        assert command("SET", lock, token_b, "NX", "PX", "60000") == "OK"
        show("Stale A release", command("EVAL", RELEASE, "1", lock, token_a), "0")
        show("Stale A publish", command("EVAL", PUBLISH, "2", lock, cache, token_a, "old"), "0")
        show("B publish", command("EVAL", PUBLISH, "2", lock, cache, token_b, "fresh"), "1")
        show("Cache", command("GET", cache), "fresh")
        show("Lock exists", command("EXISTS", lock), "0")
    finally:
        if server.poll() is None:
            server.terminate()
        try:
            server.wait(timeout=3)
        except subprocess.TimeoutExpired:
            server.kill()
            server.wait()
        sock.unlink(missing_ok=True)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scratch", type=Path)
    parser.add_argument("--inspect", action="store_true", help="inspect unsafe patterns and guarded renewal; requires Redis 8.4+")
    args = parser.parse_args()
    if args.scratch is not None:
        run_lab(args.scratch.resolve(), args.inspect)
    else:
        with tempfile.TemporaryDirectory(prefix="redis-lease-") as folder:
            run_lab(Path(folder), args.inspect)


if __name__ == "__main__":
    main()
