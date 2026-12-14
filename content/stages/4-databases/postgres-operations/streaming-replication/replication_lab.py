"""Disposable PostgreSQL 16 physical replication lab; requires local PG tools.

Run from the repository root with Python 3.13. No third-party Python packages.
Only temporary database files are created. No TCP listener is opened.
"""

import argparse
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import time
from collections.abc import Callable


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scratch-root", type=Path,
                        help="Reuse an existing scratch directory instead of making one.")
    args = parser.parse_args()
    for tool in ("initdb", "postgres", "pg_ctl", "pg_basebackup", "psql"):
        if shutil.which(tool) is None:
            raise SystemExit(f"Install PostgreSQL 16 and put {tool} on PATH.")

    env = {key: value for key, value in os.environ.items() if not key.startswith("PG")}
    env["LC_ALL"] = "C"

    def run(*command: str, timeout: int = 30) -> str:
        result = subprocess.run(command, env=env, text=True, capture_output=True,
                                timeout=timeout, check=True)
        return result.stdout.strip()

    for tool in ("initdb", "postgres", "pg_ctl", "pg_basebackup", "psql"):
        if not re.search(r"\b16\.\d+", run(tool, "--version")):
            raise SystemExit("Use PostgreSQL 16 binaries consistently for this versioned lab.")

    owns_root = args.scratch_root is None
    root = args.scratch_root or Path(tempfile.mkdtemp(prefix="sea-repl-", dir="/tmp"))
    root = root.resolve()
    if not root.is_dir() or len(str(root)) > 70 or not re.fullmatch(r"[A-Za-z0-9_./-]+", str(root)):
        raise SystemExit("Use an existing short scratch path without spaces or quotes.")
    work = root / "replication-lab"
    work.mkdir(mode=0o700)  # Refuse to overwrite an existing lab.
    primary = work / "primary"
    standby = work / "standby"
    sockets = work / "sockets"
    sockets.mkdir(mode=0o700)

    def sql(port: int, query: str) -> str:
        return run("psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1",
                   "-h", str(sockets), "-p", str(port), "-U", "lab", "-d", "postgres",
                   "-c", query)

    def wait_for(check: Callable[[], bool], label: str) -> None:
        deadline = time.monotonic() + 15
        while time.monotonic() < deadline:
            if check():
                return
            time.sleep(0.1)
        raise RuntimeError(f"Timed out waiting for {label}.")

    def pause() -> None:
        sql(55433, "SELECT pg_wal_replay_pause();")
        wait_for(lambda: sql(55433, "SELECT pg_get_wal_replay_pause_state();") == "paused",
                 "standby replay to pause")

    def resume(count: int) -> None:
        sql(55433, "SELECT pg_wal_replay_resume();")
        wait_for(lambda: sql(55433, "SELECT count(*) FROM orders;") == str(count),
                 "standby replay to catch up")

    def insert(order_id: int, mode: str) -> None:
        # All values here are lab constants, not input from a user or network.
        sql(55432, f"BEGIN; SET LOCAL synchronous_commit = '{mode}'; "
                   f"INSERT INTO orders VALUES ({order_id}, 'reserved'); COMMIT;")

    def counts(label: str, expected_primary: int, expected_standby: int) -> None:
        primary_rows = int(sql(55432, "SELECT count(*) FROM orders;"))
        standby_rows = int(sql(55433, "SELECT count(*) FROM orders;"))
        if (primary_rows, standby_rows) != (expected_primary, expected_standby):
            raise RuntimeError(f"{label}: expected {expected_primary}/{expected_standby} "
                               f"rows, got {primary_rows}/{standby_rows}.")
        print(label)
        print("primary rows:", primary_rows)
        print("standby rows:", standby_rows)

    try:
        run("initdb", "-D", str(primary), "--username=lab", "--auth-local=trust",
            "--auth-host=reject", "--encoding=UTF8", "--locale=C", "--no-instructions")
        with (primary / "postgresql.conf").open("a") as config:
            config.write(f"""
listen_addresses = ''
unix_socket_directories = '{sockets}'
unix_socket_permissions = 0700
shared_buffers = '16MB'
max_connections = 10
wal_level = replica
max_wal_senders = 4
max_replication_slots = 1
max_wal_size = '64MB'
min_wal_size = '32MB'
max_slot_wal_keep_size = '64MB'
hot_standby = on
fsync = on
synchronous_commit = on
""")
        run("pg_ctl", "-D", str(primary), "-l", str(work / "primary.log"),
            "-o", "-p 55432", "-w", "-t", "15", "start")
        sql(55432, "CREATE ROLE replicator WITH LOGIN REPLICATION;")
        sql(55432, "CREATE TABLE orders (id integer PRIMARY KEY, status text NOT NULL); "
                   "INSERT INTO orders VALUES (1, 'reserved');")
        connection = (f"host={sockets} port=55432 user=replicator "
                      "application_name=replica_a")
        run("pg_basebackup", "-d", connection, "-D", str(standby), "-R", "-X", "stream",
            "-C", "-S", "lab_slot", "--checkpoint=fast", timeout=60)
        run("pg_ctl", "-D", str(standby), "-l", str(work / "standby.log"),
            "-o", "-p 55433", "-w", "-t", "15", "start")
        wait_for(lambda: sql(55432, "SELECT count(*) FROM pg_stat_replication "
                                  "WHERE application_name = 'replica_a' "
                                  "AND state = 'streaming';") == "1", "streaming")
        resume(1)
        print("primary in recovery:", sql(55432, "SELECT pg_is_in_recovery();"))
        print("standby in recovery:", sql(55433, "SELECT pg_is_in_recovery();"))
        print("initial replication:", sql(55432, "SELECT state, sync_state "
                                               "FROM pg_stat_replication;"))

        pause()
        insert(2, "local")
        counts("Asynchronous commit with replay paused", 2, 1)
        resume(2)

        sql(55432, "ALTER SYSTEM SET synchronous_standby_names = 'FIRST 1 (replica_a)';")
        sql(55432, "SELECT pg_reload_conf();")
        wait_for(lambda: sql(55432, "SELECT count(*) FROM pg_stat_replication "
                                  "WHERE application_name = 'replica_a' "
                                  "AND sync_state = 'sync';") == "1", "synchronous selection")
        pause()
        insert(3, "on")
        counts("Synchronous flush with replay still paused", 3, 2)
        resume(3)

        insert(4, "remote_apply")
        counts("Synchronous apply with replay running", 4, 4)
        print("Primary monitoring sample (LSNs, gaps, and timings vary):")
        monitor = Path(__file__).with_name("monitor-primary.sql").read_text()
        print(sql(55432, monitor))
    except subprocess.CalledProcessError as error:
        raise RuntimeError(error.stderr.strip() or error.stdout.strip()) from error
    finally:
        # Do not delete database files if shutdown cannot be confirmed.
        for data in (standby, primary):
            if (data / "postmaster.pid").exists():
                run("pg_ctl", "-D", str(data), "-m", "fast", "-w", "-t", "15", "stop")
        shutil.rmtree(work)
        if owns_root:
            root.rmdir()


if __name__ == "__main__":
    main()
