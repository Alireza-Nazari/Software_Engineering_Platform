"""Start an isolated Redis instance and two workers; verify then clean up.

Requires redis-server on PATH and celery[redis]==5.7.0. Port 6397 must be free.
Run with: .venv/bin/python live_demo.py
"""
import os
import socket
import subprocess
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parent


def main() -> None:
    # Refuse to use an existing service on the demonstration port.
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 6397))
    os.environ["LESSON_BROKER"] = "redis://127.0.0.1:6397/0"
    os.environ["LESSON_BACKEND"] = "redis://127.0.0.1:6397/1"
    os.environ["PYTHONDONTWRITEBYTECODE"] = "1"
    from redis import Redis
    from redis.exceptions import ConnectionError as RedisConnectionError
    from tasks import app, receipt, report

    processes: list[subprocess.Popen[bytes]] = []
    with TemporaryDirectory(prefix="live-", dir=ROOT) as folder:
        with open(Path(folder) / "services.log", "wb") as log:
            try:
                processes.append(subprocess.Popen(
                    ["redis-server", "--bind", "127.0.0.1", "--port", "6397",
                     "--save", "", "--appendonly", "no", "--dir", folder],
                    stdout=log, stderr=log,
                ))
                redis = Redis(host="127.0.0.1", port=6397)
                deadline = time.monotonic() + 10
                while True:
                    try:
                        if redis.ping():
                            break
                    except RedisConnectionError:
                        if time.monotonic() >= deadline:
                            raise
                        time.sleep(0.1)
                for name, queues in (("fast", "urgent,default"), ("batch", "bulk")):
                    processes.append(subprocess.Popen(
                        [sys.executable, "-m", "celery", "-A", "tasks:app", "worker",
                         "--pool=solo", "--concurrency=1", "-Q", queues,
                         "--hostname", f"{name}@lesson", "--loglevel=INFO",
                         "--without-gossip", "--without-mingle"],
                        cwd=ROOT, stdout=log, stderr=log,
                    ))
                inspector = app.control.inspect(timeout=1)
                deadline = time.monotonic() + 20
                while True:
                    queues_by_worker = inspector.active_queues() or {}
                    if len(queues_by_worker) == 2:
                        break
                    if time.monotonic() >= deadline:
                        raise TimeoutError("workers did not become ready")
                expected = {"fast@lesson": ["default", "urgent"], "batch@lesson": ["bulk"]}
                for worker in sorted(expected):
                    actual = sorted(q["name"] for q in queues_by_worker[worker])
                    assert actual == expected[worker]
                    print(f"{worker}: {','.join(actual)}")
                result = receipt.apply_async(args=(42,))
                print("receipt result:", result.get(timeout=20))
                result.forget()
                delay_result = report.apply_async(args=(5,), countdown=1)
                print("countdown result:", delay_result.get(timeout=10))
                delay_result.forget()
                eta_result = report.apply_async(
                    args=(8,), eta=datetime.now(timezone.utc) + timedelta(seconds=1),
                )
                print("eta result:", eta_result.get(timeout=10))
                eta_result.forget()
                print("live checks passed")
            except Exception:
                log.flush()
                print(Path(folder, "services.log").read_text(), file=sys.stderr)
                raise
            finally:
                for process in reversed(processes):
                    process.terminate()
                    try:
                        process.wait(timeout=10)
                    except subprocess.TimeoutExpired:
                        process.kill()
                        process.wait()


if __name__ == "__main__":
    main()
