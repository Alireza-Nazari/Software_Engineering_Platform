"""Disposable PostgreSQL 16 / PgBouncer 1.26 transaction-pooling lab.

Run with Python 3.13 as a non-root macOS/Linux user. PostgreSQL tools and
PgBouncer must already be on PATH. No external Python packages are needed.
All generated files and sockets live in one private mktemp directory.
"""

import csv
import io
import os
from pathlib import Path
import shutil
import subprocess
import time
from collections.abc import Callable


def wait_for(predicate: Callable[[], bool], description: str) -> None:
    deadline = time.monotonic() + 15
    while time.monotonic() < deadline:
        if predicate():
            return
        time.sleep(0.05)
    raise TimeoutError(description)


def main() -> None:
    for tool in ("mktemp", "initdb", "pg_ctl", "psql", "pgbouncer"):
        if shutil.which(tool) is None:
            raise SystemExit(f"Required tool not on PATH: {tool}")
    if os.geteuid() == 0:
        raise SystemExit("Run this lab as an ordinary user, not root.")

    # A short path avoids macOS's Unix socket path-length limit.
    scratch = Path(subprocess.check_output(
        ["mktemp", "-d", "/tmp/pgbouncer-lab.XXXXXX"], text=True
    ).strip())
    pgdata = scratch / "pgdata"
    children: list[subprocess.Popen[str]] = []
    # Do not let a user's libpq service/options change this isolated lab.
    env = {key: value for key, value in os.environ.items()
           if not key.startswith("PG")}
    env["PGCONNECT_TIMEOUT"] = "2"
    env["LC_ALL"] = "C"

    def command(args: list[str], check: bool = True) -> subprocess.CompletedProcess[str]:
        result = subprocess.run(args, cwd=scratch, env=env, text=True,
                                capture_output=True, timeout=30)
        if check and result.returncode:
            # initdb errors occur before postgres.log exists; keep the evidence.
            raise RuntimeError(
                f"{args[0]} exited with status {result.returncode}:\n"
                f"{result.stdout}{result.stderr}"
            )
        return result

    def psql_args(port: int, database: str, user: str) -> list[str]:
        return ["psql", "-X", "-w", "-h", str(scratch), "-p", str(port),
                "-U", user, "-d", database, "-v", "ON_ERROR_STOP=1"]

    direct = psql_args(55432, "postgres", "lab_admin")
    app = psql_args(56432, "lab", "lab_app")
    admin = psql_args(56432, "pgbouncer", "lab_admin")

    def sql(args: list[str], statement: str) -> str:
        return command(args + ["-qAt", "-c", statement]).stdout.strip()

    def pools() -> list[dict[str, str]]:
        result = command(admin + ["--csv", "-c", "SHOW POOLS;"])
        return list(csv.DictReader(io.StringIO(result.stdout)))

    try:
        with (scratch / "clients.log").open("w") as clients_log, \
                (scratch / "pgbouncer.log").open("w") as pool_log:
            try:
                command(["initdb", "-D", str(pgdata), "-U", "lab_admin",
                         "-A", "trust", "--no-locale", "--encoding=UTF8"])
                command(["pg_ctl", "-D", str(pgdata), "-l", str(scratch / "postgres.log"),
                         "-o", f"-k {scratch} -p 55432 -h '' -c shared_buffers=8MB "
                               "-c max_connections=20 -c unix_socket_permissions=0700",
                         "-w", "start"])
                sql(direct, "CREATE ROLE lab_app LOGIN;")
                sql(direct, "CREATE DATABASE lab OWNER lab_app;")

                # trust accepts only listed users, inside a mode-0700 directory.
                (scratch / "users.txt").write_text(
                    '"lab_app" ""\n"lab_admin" ""\n', encoding="utf-8"
                )
                config = f"""[databases]
lab = host={scratch} port=55432 dbname=lab

[pgbouncer]
listen_addr =
listen_port = 56432
unix_socket_dir = {scratch}
unix_socket_mode = 0700
auth_type = trust
auth_file = {scratch}/users.txt
admin_users = lab_admin
pool_mode = transaction
default_pool_size = 1
reserve_pool_size = 0
max_db_connections = 1
max_client_conn = 10
query_wait_timeout = 30
max_prepared_statements = 100
"""
                config_path = scratch / "pgbouncer.ini"
                config_path.write_text(config, encoding="utf-8")
                pooler = subprocess.Popen(
                    ["pgbouncer", str(config_path)], cwd=scratch, env=env,
                    text=True, stdout=pool_log, stderr=subprocess.STDOUT
                )
                children.append(pooler)

                def ready() -> bool:
                    if pooler.poll() is not None:
                        raise RuntimeError("PgBouncer exited during startup")
                    return command(admin + ["-c", "SHOW VERSION;"], False).returncode == 0

                wait_for(ready, "PgBouncer did not become ready")
                print(sql(direct, "SHOW server_version;"))
                print(sql(admin, "SHOW VERSION;"))
                print("Constant through proxy:", sql(app, "SELECT 1;"))
                first = sql(app, "SELECT pg_backend_pid();")
                second = sql(app, "SELECT pg_backend_pid();")
                print("Sequential backend reuse:", first == second, "(IDs:", first, second, ")")
                assert first == second

                holder = subprocess.Popen(
                    app, cwd=scratch, env={**env, "PGAPPNAME": "lab_holder"},
                    text=True, stdin=subprocess.PIPE, stdout=clients_log,
                    stderr=subprocess.STDOUT
                )
                children.append(holder)
                assert holder.stdin is not None
                holder.stdin.write("BEGIN;\nSELECT 1;\n")
                holder.stdin.flush()
                wait_for(lambda: sql(direct,
                    "SELECT count(*) FROM pg_stat_activity "
                    "WHERE application_name = 'lab_holder' "
                    "AND state = 'idle in transaction';") == "1",
                    "Client A did not enter its idle transaction")

                borrower = subprocess.Popen(
                    app + ["-qAt", "-c", "SELECT 2;"], cwd=scratch, env=env,
                    text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE
                )
                children.append(borrower)

                def borrower_waits() -> bool:
                    return any(row["database"] == "lab" and int(row["cl_waiting"]) == 1
                               for row in pools())

                wait_for(borrower_waits, "Client B was not observed waiting")
                row = next(row for row in pools() if row["database"] == "lab")
                print("While A holds transaction:",
                      {key: row[key] for key in ("cl_waiting", "sv_active", "sv_idle")})
                holder.stdin.write("COMMIT;\n")
                holder.stdin.flush()
                output, error = borrower.communicate(timeout=10)
                if borrower.returncode:
                    raise RuntimeError(error)
                assert holder.poll() is None  # A remains connected after COMMIT.
                assert output.strip() == "2"
                print("B completes while A stays connected:", output.strip())
                holder.stdin.write("\\q\n")
                holder.stdin.close()
                holder.wait(timeout=5)

                # Deliberately wrong: untracked session state crosses borrowers.
                sql(app, "SET statement_timeout = '5s';")
                leaked = sql(app, "SHOW statement_timeout;")
                print("Next borrower inherits session timeout:", leaked)
                assert leaked == "5s"
                sql(app, "SET statement_timeout = '0';")
                scoped = sql(app, "BEGIN; SET LOCAL statement_timeout = '2s'; "
                                  "SELECT current_setting('statement_timeout'); COMMIT;")
                after = sql(app, "SHOW statement_timeout;")
                print("Transaction-local timeout:", scoped)
                print("After that transaction:", after)
                assert scoped == "2s" and after == "0"

                # These administrative commands must be sent individually.
                print(command(admin + ["-c", "SHOW POOLS;"]).stdout.strip())
                print(command(admin + ["-c", "SHOW STATS;"]).stdout.strip())
                print("All lab assertions passed. Timings and process IDs vary.")
            finally:
                # Stop clients first, then PgBouncer, then PostgreSQL.
                for child in reversed(children):
                    if child.poll() is None:
                        child.terminate()
                        try:
                            child.wait(timeout=5)
                        except subprocess.TimeoutExpired:
                            child.kill()
                            child.wait()
                if (pgdata / "postmaster.pid").exists():
                    command(["pg_ctl", "-D", str(pgdata), "-m", "immediate", "-w", "stop"])
    except Exception:
        # Report diagnostics before removing the disposable directory.
        for name in ("postgres.log", "pgbouncer.log", "clients.log"):
            log = scratch / name
            if log.exists():
                print(f"Diagnostic tail ({name}):\n" + log.read_text()[-4000:])
        raise
    finally:
        # Never remove a data directory if the server failed to stop.
        if (pgdata / "postmaster.pid").exists():
            raise RuntimeError(f"Database may still be running; retained {scratch}")
        shutil.rmtree(scratch)


if __name__ == "__main__":
    main()
