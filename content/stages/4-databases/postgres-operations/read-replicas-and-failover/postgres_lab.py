"""Disposable PostgreSQL 16 lab; pass a new directory inside your scratch folder.

Requires initdb, pg_ctl, pg_basebackup and psql on PATH. Uses private Unix sockets,
no TCP listener, no existing database, and no third-party Python packages.
"""

from __future__ import annotations

import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time


ENV = {key: value for key, value in os.environ.items() if not key.startswith("PG")}
ENV["PGCONNECT_TIMEOUT"] = "5"


def command(*args: str) -> str:
    result = subprocess.run(
        args, check=True, capture_output=True, text=True, env=ENV, timeout=60
    )
    return result.stdout.strip()


def main(root: Path) -> None:
    root = root.resolve()
    # Keep paths simple for PostgreSQL configuration strings and socket limits.
    socket_path = root / "sockets" / ".s.PGSQL.55431"
    if not re.fullmatch(r"/[A-Za-z0-9_./-]+", str(root)) or len(str(socket_path)) >= 104:
        raise ValueError("Use a scratch path without spaces or quotes and a socket path under 104 bytes")
    for binary in ("initdb", "pg_ctl", "pg_basebackup", "psql"):
        if shutil.which(binary) is None:
            raise RuntimeError(f"Missing PostgreSQL command: {binary}")
        if re.search(r"\b16\.", command(binary, "--version")) is None:
            raise RuntimeError(f"Use PostgreSQL 16 tools for this lab: {binary}")
    root.mkdir(mode=0o700, parents=False, exist_ok=False)
    primary = root / "primary"
    replica = root / "replica"
    sockets = root / "sockets"

    def sql(port: int, statement: str) -> str:
        return command(
            "psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-h", str(sockets),
            "-p", str(port), "-U", "postgres", "-d", "postgres", "-c", statement,
        )

    def wait_for(port: int, query: str, expected: str) -> None:
        deadline = time.monotonic() + 20
        while time.monotonic() < deadline:
            if sql(port, query) == expected:
                return
            time.sleep(0.1)
        raise TimeoutError(f"Condition did not become {expected!r}: {query}")

    def observe(label: str, port: int, query: str, expected: str) -> None:
        actual = sql(port, query)
        if actual != expected:
            raise AssertionError(f"{label}: expected {expected!r}, got {actual!r}")
        print(f"{label}={actual}")

    def start(data: Path, port: int) -> None:
        # The base backup copied the primary's configuration; override its port.
        command(
            "pg_ctl", "-D", str(data), "-l", str(root / f"{data.name}.log"),
            "-o", f"-p {port}", "-w", "-t", "30", "start",
        )

    try:
        sockets.mkdir(mode=0o700)
        command(
            "initdb", "-D", str(primary), "-U", "postgres", "-A", "trust",
            "--no-locale", "--encoding=UTF8",
        )
        with (primary / "postgresql.conf").open("a") as config:
            config.write(
                f"\nlisten_addresses = ''\nunix_socket_directories = '{sockets}'\n"
                "shared_buffers = '16MB'\nmax_connections = 10\n"
                "wal_level = replica\nmax_wal_senders = 4\n"
                "wal_keep_size = '64MB'\nmax_wal_size = '128MB'\n"
                "hot_standby = on\nsynchronous_commit = on\n"
                "synchronous_standby_names = ''\n"
            )
        # trust authentication is confined to this private, disposable socket directory.
        (primary / "pg_hba.conf").write_text(
            "local all all trust\nlocal replication all trust\n"
        )
        start(primary, 55431)
        sql(55431, """
            CREATE TABLE orders (order_id integer PRIMARY KEY, status text NOT NULL);
            CREATE TABLE order_lines (
                order_id integer REFERENCES orders(order_id),
                line_no integer, item text NOT NULL,
                PRIMARY KEY (order_id, line_no)
            );
        """)
        command(
            "pg_basebackup", "-h", str(sockets), "-p", "55431", "-U", "postgres",
            "-D", str(replica), "-R", "-X", "stream", "-c", "fast",
        )
        start(replica, 55432)
        wait_for(55431, "SELECT count(*) FROM pg_stat_replication", "1")
        observe("replica_in_recovery", 55432, "SELECT pg_is_in_recovery()", "t")

        # Wait for the pause to take effect; a pause request alone is insufficient.
        sql(55432, "SELECT pg_wal_replay_pause()")
        wait_for(55432, "SELECT pg_get_wal_replay_pause_state()", "paused")
        sql(55431, """
            BEGIN;
            INSERT INTO orders VALUES (42, 'paid');
            INSERT INTO order_lines VALUES (42, 1, 'notebook');
            COMMIT;
        """)
        # A separate query runs AFTER COMMIT and includes its flushed WAL record.
        token = sql(55431, "SELECT pg_current_wal_lsn()")
        if re.fullmatch(r"[0-9A-F]+/[0-9A-F]+", token) is None:
            raise ValueError("Unexpected WAL position")
        wait_for(
            55432, f"SELECT pg_last_wal_receive_lsn() >= '{token}'::pg_lsn", "t"
        )
        observe("primary_order", 55431,
                "SELECT status FROM orders WHERE order_id=42", "paid")
        observe("replica_rows_while_paused", 55432,
                "SELECT count(*) FROM orders", "0")
        observe("received_and_flushed_target", 55432,
                f"SELECT pg_last_wal_receive_lsn() >= '{token}'::pg_lsn", "t")
        observe("replayed_target", 55432,
                f"SELECT pg_last_wal_replay_lsn() >= '{token}'::pg_lsn", "f")
        observe("sender_connected", 55431,
                "SELECT count(*) = 1 FROM pg_stat_replication", "t")
        sql(55432, "SELECT pg_wal_replay_resume()")
        wait_for(
            55432, f"SELECT pg_last_wal_replay_lsn() >= '{token}'::pg_lsn", "t"
        )
        observe("replica_after_replay", 55432,
                "SELECT status FROM orders WHERE order_id=42", "paid")
        observe("replica_line_after_replay", 55432,
                "SELECT item FROM order_lines WHERE order_id=42 AND line_no=1",
                "notebook")

        # This controlled switchover has no other clients or automatic restart manager.
        command("pg_ctl", "-D", str(primary), "-m", "fast", "-w", "stop")
        print("old_primary_stopped=true")
        observe("promotion_completed", 55432, "SELECT pg_promote(true, 20)", "t")
        observe("new_primary_in_recovery", 55432, "SELECT pg_is_in_recovery()", "f")
        sql(55432, "INSERT INTO orders VALUES (43, 'new')")
        observe("new_primary_rows", 55432, "SELECT count(*) FROM orders", "2")
    finally:
        # Try both shutdowns even if one fails; preserve all files on any failure.
        shutdown_errors: list[str] = []
        for data in (replica, primary):
            if (data / "postmaster.pid").exists():
                try:
                    command("pg_ctl", "-D", str(data), "-m", "fast", "-w", "stop")
                except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as error:
                    shutdown_errors.append(f"{data}: {error}")
        if shutdown_errors:
            raise RuntimeError(
                f"Preserving {root}; shutdown failed: " + "; ".join(shutdown_errors)
            )
        shutil.rmtree(root)
    print("lab_passed=true")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3 postgres_lab.py NEW_DIRECTORY_INSIDE_SCRATCH")
    try:
        main(Path(sys.argv[1]))
    except subprocess.CalledProcessError as error:
        print(error.stderr, file=sys.stderr)
        raise SystemExit(error.returncode) from error
