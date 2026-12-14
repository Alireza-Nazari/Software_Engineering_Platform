"""Rehearse PostgreSQL 16 -> 17 in disposable clusters on macOS or Linux.

Python 3.13, standard library only. Pass an existing private scratch directory.
All database files and logs stay in its new pg-lab child. Existing clusters and
system services are never used. Cleanup attempts to stop both disposable servers
after success or failure.
"""

from __future__ import annotations

import argparse
import os
from pathlib import Path
import subprocess


def rehearse(work: Path, old_bin: Path, new_bin: Path) -> None:
    work = work.resolve()
    if not work.is_dir() or work.stat().st_mode & 0o077:
        raise ValueError("Use an existing private directory created by mktemp -d.")
    for binary_dir, major in ((old_bin, "16"), (new_bin, "17")):
        version = subprocess.check_output(
            [str(binary_dir / "postgres"), "--version"], text=True
        )
        if version.split()[2].split(".")[0] != major:
            raise ValueError(f"This lab requires PostgreSQL {major}: {binary_dir}")

    root = work / "pg-lab"
    old_data, new_data = root / "old", root / "new"
    socket_dir = root / "socket"
    if len(str(socket_dir).encode()) > 75:
        raise ValueError("Use a shorter scratch path, such as /tmp/sea-upgrades.XXXXXX.")
    root.mkdir(mode=0o700)  # Refuse to overwrite a previous rehearsal.
    socket_dir.mkdir(mode=0o700)
    env = {key: value for key, value in os.environ.items() if not key.startswith("PG")}
    env.update(PGCONNECT_TIMEOUT="5", LC_ALL="C", TMPDIR=str(root))

    def run(label: str, args: list[str]) -> str:
        result = subprocess.run(
            args, cwd=root, env=env, text=True, capture_output=True, check=False
        )
        log = root / f"{label}.log"
        log.write_text(result.stdout + result.stderr)
        if result.returncode:
            raise RuntimeError(f"{label} failed; inspect {log}")
        return result.stdout.strip()

    def start(binary_dir: Path, data: Path, label: str) -> None:
        run(label, [str(binary_dir / "pg_ctl"), "-D", str(data),
                    "-l", str(root / f"{label}-server.log"), "-w", "-t", "15", "start"])

    def stop(binary_dir: Path, data: Path, label: str) -> None:
        if (data / "postmaster.pid").exists():
            run(label, [str(binary_dir / "pg_ctl"), "-D", str(data),
                        "-m", "fast", "-w", "-t", "15", "stop"])

    def sql(binary_dir: Path, label: str, statement: str, user: str = "lab_owner") -> str:
        return run(label, [str(binary_dir / "psql"), "-X", "-qAt",
                           "-v", "ON_ERROR_STOP=1", "-h", str(socket_dir),
                           "-p", "55439", "-U", user, "-d", "postgres",
                           "-c", statement])

    def expect(label: str, actual: str, expected: str) -> None:
        if actual != expected:
            raise AssertionError(f"{label}: expected {expected!r}, got {actual!r}")
        print(f"{label}: {actual}", flush=True)

    try:
        for label, binary_dir, data in (
            ("old", old_bin, old_data), ("new", new_bin, new_data)
        ):
            run(f"init-{label}", [str(binary_dir / "initdb"), "-D", str(data),
                                  "-U", "lab_owner", "--auth-local=trust",
                                  "--auth-host=reject", "--no-locale", "--encoding=UTF8",
                                  "--wal-segsize=1"])
            # Only a private Unix socket; small limits apply to this tiny lab.
            with (data / "postgresql.conf").open("a") as config:
                config.write(
                    "\nlisten_addresses = ''\nport = 55439\n"
                    f"unix_socket_directories = '{str(socket_dir).replace(chr(39), chr(39) * 2)}'\n"
                    "shared_buffers = '16MB'\nmax_connections = 10\n"
                    "min_wal_size = '2MB'\nmax_wal_size = '32MB'\n"
                )

        start(old_bin, old_data, "start-old")
        print("Source: " + sql(old_bin, "version-old", "SHOW server_version;"), flush=True)
        sql(old_bin, "seed", """
            CREATE TABLE customers (id integer PRIMARY KEY, name text NOT NULL);
            CREATE TABLE orders (
                id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                customer_id integer NOT NULL REFERENCES customers(id),
                total_cents integer NOT NULL CHECK (total_cents > 0)
            );
            INSERT INTO customers VALUES (1, 'Mina');
            INSERT INTO orders (customer_id, total_cents) VALUES (1, 1250), (1, 2750);
            CREATE ROLE lab_app LOGIN;
            GRANT SELECT ON customers TO lab_app;
            GRANT SELECT, INSERT ON orders TO lab_app;
            GRANT USAGE ON SEQUENCE orders_id_seq TO lab_app;
            ANALYZE;
        """)
        summary = "SELECT count(*), sum(total_cents) FROM orders;"
        expect("Before", sql(old_bin, "before", summary), "2|4000")
        stop(old_bin, old_data, "stop-old")

        upgrade = [str(new_bin / "pg_upgrade"), "--old-bindir", str(old_bin),
                   "--new-bindir", str(new_bin), "--old-datadir", str(old_data),
                   "--new-datadir", str(new_data), "--socketdir", str(socket_dir),
                   "--old-port=55439", "--new-port=55439", "--username=lab_owner",
                   "--copy", "--jobs=1"]
        run("check", upgrade + ["--check"])
        print("Compatibility check: passed", flush=True)
        run("upgrade", upgrade)
        print("Copy upgrade: passed", flush=True)
        start(new_bin, new_data, "start-new")
        print("Target: " + sql(new_bin, "version-new", "SHOW server_version;"), flush=True)
        run("analyze", [str(new_bin / "vacuumdb"), "-h", str(socket_dir), "-p", "55439",
                        "-U", "lab_owner", "--all", "--analyze-in-stages"])
        expect("After (application role)", sql(new_bin, "after", summary, "lab_app"), "2|4000")
        expect("Rows", sql(new_bin, "rows", """
            SELECT id, customer_id, total_cents FROM orders ORDER BY id;
        """, "lab_app"), "1|1|1250\n2|1|2750")
        expect("Customer totals", sql(new_bin, "join", """
            SELECT c.name, sum(o.total_cents)
            FROM customers c JOIN orders o ON o.customer_id = c.id
            GROUP BY c.id, c.name ORDER BY c.id;
        """, "lab_app"), "Mina|4000")
        print("Plan (may vary):\n" + sql(new_bin, "plan",
              "EXPLAIN (COSTS OFF) SELECT sum(total_cents) FROM orders;"), flush=True)
        expect("New order", sql(new_bin, "insert", """
            INSERT INTO orders (customer_id, total_cents) VALUES (1, 900) RETURNING id;
        """, "lab_app"), "3")
        # A negative test proves that the migrated foreign key still rejects bad data.
        sql(new_bin, "foreign-key", """
            DO $$
            BEGIN
                BEGIN
                    INSERT INTO orders (customer_id, total_cents) VALUES (99, 900);
                    RAISE EXCEPTION 'Missing foreign-key enforcement';
                EXCEPTION WHEN foreign_key_violation THEN
                    NULL;
                END;
            END;
            $$;
        """, "lab_app")
        print("Foreign key: rejected unknown customer", flush=True)
        expect("Target after write", sql(new_bin, "after-write", summary), "3|4900")
        stop(new_bin, new_data, "stop-new")

        # Demonstrate staleness with COPY mode, never restart an old linked cluster.
        start(old_bin, old_data, "restart-old")
        expect("Old copy after target write", sql(old_bin, "stale-old", summary), "2|4000")
    finally:
        try:
            stop(new_bin, new_data, "cleanup-new")
        finally:
            stop(old_bin, old_data, "cleanup-old")
    print("All rehearsal assertions passed; both servers stopped.", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--work-dir", required=True, type=Path)
    parser.add_argument("--old-bin", required=True, type=Path)
    parser.add_argument("--new-bin", required=True, type=Path)
    args = parser.parse_args()
    rehearse(args.work_dir, args.old_bin.resolve(), args.new_bin.resolve())
