"""Run the lesson's ordered two-session lab in its disposable PostgreSQL cluster.

Run with Python 3.13 and PostgreSQL 16 binaries on PATH. This script creates and
removes one temporary cluster. No Python packages are needed: each Session owns
a persistent psql connection. Handshakes, rather than sleeps or threads,
establish the exact transaction interleaving. Requires macOS or Linux.
"""

from __future__ import annotations

import os
from pathlib import Path
import pwd
import select
import shlex
import shutil
import subprocess
import tempfile
import time


class Session:
    def __init__(self, socket_dir: Path) -> None:
        # Ignore external PostgreSQL connection configuration for this local lab.
        env = {key: value for key, value in os.environ.items() if not key.startswith("PG")}
        env["PGCONNECT_TIMEOUT"] = "5"
        self.proc = subprocess.Popen(
            ["psql", "-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-h", str(socket_dir),
             "-p", "55439", "-U", pwd.getpwuid(os.getuid()).pw_name, "-d", "postgres"],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
            env=env,
        )
        self.buffer = b""
        self.counter = 0
        try:
            self.run("SET statement_timeout = '5s';")
        except BaseException:
            self.close()
            raise

    def run(self, sql: str) -> list[str]:
        assert self.proc.stdin is not None
        assert self.proc.stdout is not None
        self.counter += 1
        marker = f"__lesson_done_{self.counter}__"
        self.proc.stdin.write(f"{sql}\n\\echo {marker}\n".encode())
        self.proc.stdin.flush()
        rows: list[str] = []
        deadline = time.monotonic() + 10
        while True:
            while b"\n" in self.buffer:
                raw, self.buffer = self.buffer.split(b"\n", 1)
                line = raw.decode().rstrip("\r")
                if line == marker:
                    return rows
                rows.append(line)
            remaining = deadline - time.monotonic()
            if remaining <= 0 or not select.select([self.proc.stdout], [], [], remaining)[0]:
                raise TimeoutError(f"psql did not finish: {sql}")
            chunk = os.read(self.proc.stdout.fileno(), 65536)
            if not chunk:
                raise RuntimeError("psql exited: " + "\n".join(rows))
            self.buffer += chunk

    def close(self) -> None:
        if self.proc.stdin is not None:
            self.proc.stdin.close()
        try:
            self.proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            self.proc.kill()
            self.proc.wait()
        if self.proc.stdout is not None:
            self.proc.stdout.close()


def expect(session: Session, label: str, sql: str, expected: list[str]) -> None:
    actual = session.run(sql)
    if actual != expected:
        raise AssertionError(f"{label}: expected {expected!r}, got {actual!r}")
    print(f"{label}: {', '.join(actual) if actual else '(no rows)'}")


def main(socket_dir: Path) -> None:
    sessions: list[Session] = []
    try:
        a = Session(socket_dir)
        sessions.append(a)
        b = Session(socket_dir)
        sessions.append(b)
        print("PostgreSQL:", a.run("SHOW server_version;")[0])
        a.run("CREATE TABLE accounts (id integer PRIMARY KEY, balance integer NOT NULL);"
              "INSERT INTO accounts VALUES (1, 100), (2, 100);")

        print("\nIntermediate: another transaction's uncommitted write")
        for level in ("READ COMMITTED", "READ UNCOMMITTED"):
            a.run("BEGIN; UPDATE accounts SET balance = 20 WHERE id = 1;")
            expect(a, "A reads its own write", "SELECT balance FROM accounts WHERE id = 1;", ["20"])
            b.run(f"BEGIN ISOLATION LEVEL {level};")
            expect(b, "B requested level", "SHOW transaction_isolation;", [level.lower()])
            expect(b, "B before A rolls back", "SELECT balance FROM accounts WHERE id = 1;", ["100"])
            a.run("ROLLBACK;")
            expect(b, "B after A rolls back", "SELECT balance FROM accounts WHERE id = 1;", ["100"])
            b.run("COMMIT;")

        print("\nAdvanced: a fresh snapshot for each statement")
        b.run("BEGIN ISOLATION LEVEL READ COMMITTED;")
        expect(b, "B first read", "SELECT balance FROM accounts WHERE id = 1;", ["100"])
        a.run("BEGIN; UPDATE accounts SET balance = 80 WHERE id = 1; COMMIT;")
        expect(b, "B second read", "SELECT balance FROM accounts WHERE id = 1;", ["80"])
        b.run("COMMIT;")

        print("\nReal world: two queries mix states across one transfer")
        a.run("UPDATE accounts SET balance = 100;")
        b.run("BEGIN ISOLATION LEVEL READ COMMITTED;")
        expect(b, "B account 1", "SELECT balance FROM accounts WHERE id = 1;", ["100"])
        a.run("BEGIN; UPDATE accounts SET balance = balance - 10 WHERE id = 1;"
              "UPDATE accounts SET balance = balance + 10 WHERE id = 2; COMMIT;")
        expect(b, "B account 2", "SELECT balance FROM accounts WHERE id = 2;", ["110"])
        expect(b, "B one-statement total", "SELECT sum(balance) FROM accounts;", ["200"])
        b.run("COMMIT;")
        print("Query plan (planner choices may vary):")
        print("\n".join(a.run("EXPLAIN (COSTS OFF) SELECT sum(balance) FROM accounts;")))

        print("\nOne-row decision: check and subtract together")
        a.run("UPDATE accounts SET balance = 100 WHERE id = 1;")
        debit = ("UPDATE accounts SET balance = balance - 80 "
                 "WHERE id = 1 AND balance >= 80 RETURNING balance;")
        a.run("BEGIN ISOLATION LEVEL READ COMMITTED;")
        expect(a, "First debit", debit, ["20"])
        a.run("COMMIT;")
        b.run("BEGIN ISOLATION LEVEL READ COMMITTED;")
        expect(b, "Second debit", debit, [])
        b.run("COMMIT;")

        print("\nDiagnostics")
        a.run("BEGIN ISOLATION LEVEL READ COMMITTED;")
        expect(a, "Current isolation", "SHOW transaction_isolation;", ["read committed"])
        expect(a, "Fresh-cluster default", "SHOW default_transaction_isolation;", ["read committed"])
        a.run("ROLLBACK;")
        print("All database assertions passed.")
    finally:
        for session in reversed(sessions):
            session.close()


def run_local() -> None:
    for binary in ("initdb", "pg_ctl", "psql"):
        if shutil.which(binary) is None:
            raise SystemExit(f"Install PostgreSQL 16 and provide {binary} on PATH.")
    env = {key: value for key, value in os.environ.items() if not key.startswith("PG")}
    # Honor TMPDIR so all verification artifacts can share one scratch folder.
    # Keep the name short enough for macOS's Unix socket path limit.
    lab_dir = Path(tempfile.mkdtemp(prefix="pg-"))
    data = lab_dir / "data"
    try:
        with (lab_dir / "initdb.log").open("w") as log:
            subprocess.run(
                ["initdb", "-D", str(data), "-A", "trust", "--no-locale",
                 "--encoding=UTF8", "--wal-segsize=1", "--no-sync",
                 "-U", pwd.getpwuid(os.getuid()).pw_name],
                stdout=log, check=True, env=env,
            )
        # A local socket only: never connect to an existing application database.
        server_options = shlex.join([
            "-k", str(lab_dir), "-p", "55439", "-c", "listen_addresses=",
            "-c", "shared_buffers=16MB", "-c", "max_connections=10",
            "-c", "min_wal_size=2MB", "-c", "max_wal_size=16MB",
        ])
        subprocess.run(
            ["pg_ctl", "-D", str(data), "-l", str(lab_dir / "postgres.log"),
             "-o", server_options, "-w", "start"],
            stdout=subprocess.DEVNULL, check=True, env=env,
        )
        main(lab_dir)
    finally:
        if (data / "postmaster.pid").exists():
            subprocess.run(
                ["pg_ctl", "-D", str(data), "-m", "immediate", "-w", "stop"],
                stdout=subprocess.DEVNULL, check=True, env=env,
            )
        shutil.rmtree(lab_dir)


if __name__ == "__main__":
    run_local()
