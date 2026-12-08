"""Run the repeatable-read lesson's two-session lab in a disposable PostgreSQL cluster.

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
            ["psql", "-X", "-qAt", "-h", str(socket_dir),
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

    def send(self, sql: str) -> str:
        assert self.proc.stdin is not None
        self.counter += 1
        marker = f"__lesson_done_{self.counter}__"
        self.proc.stdin.write(f"{sql}\n\\echo {marker}\n".encode())
        self.proc.stdin.flush()
        return marker

    def is_blocked(self, wait: float = 0.5) -> bool:
        """True if psql has produced no output yet, as when waiting for a row lock."""
        assert self.proc.stdout is not None
        return b"\n" not in self.buffer and not select.select([self.proc.stdout], [], [], wait)[0]

    def receive(self, marker: str) -> list[str]:
        assert self.proc.stdout is not None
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
                raise TimeoutError(f"psql did not finish: {marker}")
            chunk = os.read(self.proc.stdout.fileno(), 65536)
            if not chunk:
                raise RuntimeError("psql exited: " + "\n".join(rows))
            self.buffer += chunk

    def run(self, sql: str) -> list[str]:
        return self.receive(self.send(sql))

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


SERIAL_ERROR = "ERROR:  could not serialize access due to concurrent update"
ABORTED = "ERROR:  current transaction is aborted, commands ignored until end of transaction block"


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
        read1 = "SELECT balance FROM accounts WHERE id = 1;"

        print("\n1. Same row, read twice")
        for level in ("READ COMMITTED", "REPEATABLE READ"):
            a.run("UPDATE accounts SET balance = 100 WHERE id = 1;")
            b.run(f"BEGIN ISOLATION LEVEL {level};")
            expect(b, f"{level}: B first read", read1, ["100"])
            a.run("UPDATE accounts SET balance = 80 WHERE id = 1;")  # autocommits
            second = ["80"] if level == "READ COMMITTED" else ["100"]
            expect(b, f"{level}: B second read", read1, second)
            b.run("COMMIT;")
            expect(b, f"{level}: B after its COMMIT", read1, ["80"])

        print("\n2. The snapshot starts at the first query, not at BEGIN")
        a.run("UPDATE accounts SET balance = 100 WHERE id = 1;")
        b.run("BEGIN ISOLATION LEVEL REPEATABLE READ;")
        a.run("UPDATE accounts SET balance = 70 WHERE id = 1;")
        expect(b, "B first query (A already committed 70)", read1, ["70"])
        a.run("UPDATE accounts SET balance = 60 WHERE id = 1;")
        expect(b, "B second query (A committed 60)", read1, ["70"])
        b.run("COMMIT;")

        print("\n3. A report that reads two accounts with two queries")
        a.run("UPDATE accounts SET balance = 100;")
        b.run("BEGIN ISOLATION LEVEL REPEATABLE READ;")
        expect(b, "B account 1", read1, ["100"])
        a.run("BEGIN; UPDATE accounts SET balance = balance - 10 WHERE id = 1;"
              "UPDATE accounts SET balance = balance + 10 WHERE id = 2; COMMIT;")
        expect(b, "B account 2", "SELECT balance FROM accounts WHERE id = 2;", ["100"])
        b.run("COMMIT;")
        expect(b, "fresh read of account 2", "SELECT balance FROM accounts WHERE id = 2;", ["110"])

        print("\n4. Phantoms: new rows in a repeated query")
        a.run("CREATE TABLE orders (id integer PRIMARY KEY, status text NOT NULL);"
              "INSERT INTO orders VALUES (1, 'open'), (2, 'open');")
        count = "SELECT count(*) FROM orders WHERE status = 'open';"
        for level in ("READ COMMITTED", "REPEATABLE READ"):
            b.run(f"BEGIN ISOLATION LEVEL {level};")
            expect(b, f"{level}: B first count", count, ["2"])
            a.run("INSERT INTO orders VALUES (3, 'open');")
            second = ["3"] if level == "READ COMMITTED" else ["2"]
            expect(b, f"{level}: B second count", count, second)
            b.run("COMMIT;")
            a.run("DELETE FROM orders WHERE id = 3;")

        print("\n5. Lost update: read, compute in the application, write back")
        a.run("UPDATE accounts SET balance = 100 WHERE id = 1;")
        a.run("BEGIN ISOLATION LEVEL READ COMMITTED;")
        b.run("BEGIN ISOLATION LEVEL READ COMMITTED;")
        expect(a, "A reads", read1, ["100"])
        expect(b, "B reads", read1, ["100"])
        a.run("UPDATE accounts SET balance = 90 WHERE id = 1; COMMIT;")  # 100 - 10
        b.run("UPDATE accounts SET balance = 90 WHERE id = 1; COMMIT;")  # 100 - 10 again
        expect(a, "final balance after two debits of 10", read1, ["90"])

        print("\n6. The same schedule at repeatable read")
        a.run("UPDATE accounts SET balance = 100 WHERE id = 1;")
        a.run("BEGIN ISOLATION LEVEL REPEATABLE READ;")
        b.run("BEGIN ISOLATION LEVEL REPEATABLE READ;")
        expect(a, "A reads", read1, ["100"])
        expect(b, "B reads", read1, ["100"])
        a.run("UPDATE accounts SET balance = 90 WHERE id = 1; COMMIT;")
        expect(b, "B writes 90", "UPDATE accounts SET balance = 90 WHERE id = 1;", [SERIAL_ERROR])
        expect(b, "B reads again", read1, [ABORTED])
        b.run("ROLLBACK;")
        print("B retries in a new transaction:")
        b.run("BEGIN ISOLATION LEVEL REPEATABLE READ;")
        expect(b, "B re-reads", read1, ["90"])
        expect(b, "B writes", "UPDATE accounts SET balance = balance - 10 WHERE id = 1 RETURNING balance;", ["80"])
        b.run("COMMIT;")
        expect(a, "final balance after two debits of 10", read1, ["80"])

        print("\n7. A relative update never loses a change at read committed")
        a.run("UPDATE accounts SET balance = 100 WHERE id = 1;")
        a.run("BEGIN ISOLATION LEVEL READ COMMITTED;")
        b.run("BEGIN ISOLATION LEVEL READ COMMITTED;")
        a.run("UPDATE accounts SET balance = balance - 10 WHERE id = 1; COMMIT;")
        b.run("UPDATE accounts SET balance = balance - 10 WHERE id = 1; COMMIT;")
        expect(a, "final balance", read1, ["80"])

        print("\n8. Diagnostics")
        b.run("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;")
        expect(b, "level", "SHOW transaction_isolation;", ["repeatable read"])
        expect(b, "read only", "SHOW transaction_read_only;", ["on"])
        b.run("COMMIT;")

        print("\n9. Pessimistic locking: SELECT ... FOR UPDATE at read committed")
        a.run("UPDATE accounts SET balance = 100 WHERE id = 1;")
        lock1 = "SELECT balance FROM accounts WHERE id = 1 FOR UPDATE;"
        a.run("BEGIN ISOLATION LEVEL READ COMMITTED;")
        b.run("BEGIN ISOLATION LEVEL READ COMMITTED;")
        expect(a, "A locks the row and reads", lock1, ["100"])
        waiting = b.send(lock1)
        assert b.is_blocked(), "B should wait for A's row lock"
        print("B asks for the lock: waiting")
        a.run("UPDATE accounts SET balance = 90 WHERE id = 1; COMMIT;")
        got = b.receive(waiting)
        assert got == ["90"], got
        print("B gets the lock after A commits and reads:", got[0])
        expect(b, "B writes 90 - 10", "UPDATE accounts SET balance = 80 WHERE id = 1 RETURNING balance;", ["80"])
        b.run("COMMIT;")
        expect(a, "final balance after two debits of 10", read1, ["80"])

        print("\n9b. FOR UPDATE at repeatable read")
        a.run("UPDATE accounts SET balance = 100 WHERE id = 1;")
        b.run("BEGIN ISOLATION LEVEL REPEATABLE READ;")
        expect(b, "B reads", read1, ["100"])
        a.run("UPDATE accounts SET balance = 90 WHERE id = 1;")
        expect(b, "B locks the row", lock1, [SERIAL_ERROR])
        b.run("ROLLBACK;")

        print("\n10. A conditional relative update")
        debit = "UPDATE accounts SET balance = balance - 10 WHERE id = 1 AND balance >= 10 RETURNING balance;"
        a.run("UPDATE accounts SET balance = 5 WHERE id = 1;")
        expect(a, "balance 5, debit 10", debit, [])
        a.run("UPDATE accounts SET balance = 25 WHERE id = 1;")
        expect(a, "balance 25, debit 10", debit, ["15"])

        print("\n11. Row versions: xmin, xmax and the snapshot")
        a.run("UPDATE accounts SET balance = 100 WHERE id = 1;")
        peek = "SELECT xmin, xmax, balance FROM accounts WHERE id = 1;"
        b.run("BEGIN ISOLATION LEVEL REPEATABLE READ;")
        print("B before:", b.run(peek)[0])
        print("B snapshot:", b.run("SELECT pg_current_snapshot();")[0])
        a.run("UPDATE accounts SET balance = 80 WHERE id = 1;")
        b_after = b.run(peek)[0]
        a_after = a.run(peek)[0]
        print("B after A's commit:", b_after)
        print("A (new version):", a_after)
        b_xmin, b_xmax, b_balance = b_after.split("|")
        a_xmin, a_xmax, a_balance = a_after.split("|")
        assert (b_balance, a_balance) == ("100", "80")
        assert b_xmax == a_xmin and a_xmax == "0"
        b.run("COMMIT;")

        print("\n12. What psql itself prints for the READ ONLY report")
        env = {key: value for key, value in os.environ.items() if not key.startswith("PG")}
        report = subprocess.run(
            ["psql", "-X", "-h", str(socket_dir), "-p", "55439",
             "-U", pwd.getpwuid(os.getuid()).pw_name, "-d", "postgres"],
            input="BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;\n"
                  "SHOW transaction_isolation;\nSHOW transaction_read_only;\nCOMMIT;\n",
            capture_output=True, text=True, env=env, check=True,
        ).stdout
        print("\n".join(line.rstrip() for line in report.splitlines()))

        print("\n13. Debugging a 40001: check the level, then read the SQLSTATE")
        a.run("UPDATE accounts SET balance = 100 WHERE id = 1;")
        b.run("\\set VERBOSITY sqlstate")
        b.run("BEGIN ISOLATION LEVEL REPEATABLE READ;")
        expect(b, "B level", "SHOW transaction_isolation;", ["repeatable read"])
        expect(b, "B reads", read1, ["100"])
        a.run("UPDATE accounts SET balance = 90 WHERE id = 1;")
        expect(b, "B writes", "UPDATE accounts SET balance = 90 WHERE id = 1;", ["ERROR:  40001"])
        b.run("ROLLBACK;")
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
