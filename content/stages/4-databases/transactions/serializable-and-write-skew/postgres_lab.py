"""Run the serializable and write-skew lesson's two-session lab in a disposable PostgreSQL cluster.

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


SSI_ERROR = "ERROR:  could not serialize access due to read/write dependencies among transactions"


def count_on_call(session: Session) -> list[str]:
    return session.run("SELECT count(*) FROM engineers WHERE on_call;")


def main(socket_dir: Path) -> None:
    sessions: list[Session] = []
    try:
        a = Session(socket_dir)
        sessions.append(a)
        b = Session(socket_dir)
        sessions.append(b)
        c = Session(socket_dir)
        sessions.append(c)
        for s in (a, b, c):
            s.run("\\set VERBOSITY terse")
        print("PostgreSQL:", a.run("SHOW server_version;")[0])
        a.run("CREATE TABLE engineers (id integer PRIMARY KEY, name text NOT NULL, on_call boolean NOT NULL);")
        reset = "DELETE FROM engineers; INSERT INTO engineers VALUES (1, 'Ana', true), (2, 'Ben', true);"
        check = "SELECT count(*) FROM engineers WHERE on_call;"
        go_off1 = "UPDATE engineers SET on_call = false WHERE id = 1;"
        go_off2 = "UPDATE engineers SET on_call = false WHERE id = 2;"

        for level in ("READ COMMITTED", "REPEATABLE READ"):
            print(f"\n1. Write skew at {level}")
            a.run(reset)
            a.run(f"BEGIN ISOLATION LEVEL {level};")
            b.run(f"BEGIN ISOLATION LEVEL {level};")
            expect(a, "Ana checks how many are on call", check, ["2"])
            expect(b, "Ben checks how many are on call", check, ["2"])
            a.run(go_off1)
            b.run(go_off2)
            a.run("COMMIT;")
            b.run("COMMIT;")
            expect(c, "engineers on call at the end", check, ["0"])

        print("\n2. The same schedule at SERIALIZABLE")
        a.run(reset)
        a.run("BEGIN ISOLATION LEVEL SERIALIZABLE;")
        b.run("BEGIN ISOLATION LEVEL SERIALIZABLE;")
        expect(a, "Ana checks how many are on call", check, ["2"])
        expect(b, "Ben checks how many are on call", check, ["2"])
        a.run(go_off1)
        print("Ana updates her own row: ok")
        b.run(go_off2)
        print("Ben updates his own row: ok")
        assert a.run("COMMIT;") == []
        print("Ana commits: ok")
        expect(b, "Ben commits", "COMMIT;", [SSI_ERROR])
        expect(c, "engineers on call after Ben's failure", check, ["1"])

        print("\n3. Ben retries in a new transaction")
        b.run("BEGIN ISOLATION LEVEL SERIALIZABLE;")
        expect(b, "Ben checks again", check, ["1"])
        print("Ben sees 1 on call, so he must not leave. His code rolls back.")
        b.run("ROLLBACK;")

        print("\n4. The full error message, with detail and hint")
        a.run(reset)
        for s in (a, b):
            s.run("\\set VERBOSITY default")
            s.run("BEGIN ISOLATION LEVEL SERIALIZABLE;")
            s.run(check)
        a.run(go_off1)
        b.run(go_off2)
        a.run("COMMIT;")
        for line in b.run("COMMIT;"):
            print(line)
        b.run("ROLLBACK;")
        for s in (a, b):
            s.run("\\set VERBOSITY terse")

        print("\n5. Whoever commits second is the one that fails")
        a.run(reset)
        a.run("BEGIN ISOLATION LEVEL SERIALIZABLE;")
        b.run("BEGIN ISOLATION LEVEL SERIALIZABLE;")
        a.run(check)
        b.run(check)
        a.run(go_off1)
        b.run(go_off2)
        b.run("COMMIT;")
        expect(a, "Ana commits second", "COMMIT;", [SSI_ERROR])
        expect(c, "on call", check, ["1"])

        print("\n6. Predicate locks that PostgreSQL keeps (SIReadLock)")
        a.run(reset)
        a.run("BEGIN ISOLATION LEVEL SERIALIZABLE;")
        a.run(check)
        locks = c.run("SELECT locktype, relation::regclass, mode FROM pg_locks WHERE mode = 'SIReadLock' ORDER BY 1, 2;")
        for line in locks:
            print(line)
        a.run("ROLLBACK;")

        print("\n7. Pessimistic fix: lock the rows you read, at read committed")
        a.run(reset)
        lock_all = "SELECT count(*) FROM (SELECT 1 FROM engineers WHERE on_call FOR UPDATE) s;"
        a.run("BEGIN ISOLATION LEVEL READ COMMITTED;")
        b.run("BEGIN ISOLATION LEVEL READ COMMITTED;")
        expect(a, "Ana locks the on-call rows and counts", lock_all, ["2"])
        waiting = b.send(lock_all)
        assert b.is_blocked(), "Ben should wait for Ana's row locks"
        print("Ben asks for the same locks: waiting")
        a.run(go_off1)
        a.run("COMMIT;")
        got = b.receive(waiting)
        print("Ben gets his answer after Ana commits:", got[0])
        assert got == ["1"], got
        b.run("ROLLBACK;")
        expect(c, "engineers on call at the end", check, ["1"])

        print("\n8. Write skew with inserts: two bookings for one room")
        a.run("CREATE TABLE bookings (id serial PRIMARY KEY, room integer NOT NULL, hour integer NOT NULL);")
        taken = "SELECT count(*) FROM bookings WHERE room = 1 AND hour = 9;"
        book = "INSERT INTO bookings (room, hour) VALUES (1, 9);"
        for level in ("REPEATABLE READ", "SERIALIZABLE"):
            a.run("DELETE FROM bookings;")
            a.run(f"BEGIN ISOLATION LEVEL {level};")
            b.run(f"BEGIN ISOLATION LEVEL {level};")
            expect(a, f"{level}: Ana looks for a booking", taken, ["0"])
            expect(b, f"{level}: Ben looks for a booking", taken, ["0"])
            a.run(book)
            b.run(book)
            a.run("COMMIT;")
            result = b.run("COMMIT;")
            print(f"{level}: Ben commits:", result[0] if result else "ok")
            expect(c, f"{level}: bookings for room 1 at 9:00", taken, ["2" if level == "REPEATABLE READ" else "1"])

        print("\n9. A constraint beats any isolation level for this rule")
        a.run("DELETE FROM bookings;")
        a.run("ALTER TABLE bookings ADD CONSTRAINT one_booking UNIQUE (room, hour);")
        a.run("BEGIN ISOLATION LEVEL READ COMMITTED;")
        b.run("BEGIN ISOLATION LEVEL READ COMMITTED;")
        a.run(book)
        waiting = b.send(book)
        assert b.is_blocked(), "Ben's insert should wait for Ana"
        print("Ben's insert: waiting")
        a.run("COMMIT;")
        print("Ben's insert after Ana commits:", b.receive(waiting)[0])
        b.run("ROLLBACK;")
        expect(c, "bookings for room 1 at 9:00", taken, ["1"])

        print("\n10. Diagnostics")
        b.run("BEGIN ISOLATION LEVEL SERIALIZABLE READ ONLY DEFERRABLE;")
        expect(b, "level", "SHOW transaction_isolation;", ["serializable"])
        expect(b, "deferrable", "SHOW transaction_deferrable;", ["on"])
        b.run("COMMIT;")
        expect(b, "default level", "SHOW default_transaction_isolation;", ["read committed"])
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
