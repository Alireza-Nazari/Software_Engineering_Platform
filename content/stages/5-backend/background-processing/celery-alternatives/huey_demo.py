"""Run a real Huey consumer against a private, disposable SQLite queue."""

import os
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory


def main() -> None:
    lesson_dir = Path(__file__).resolve().parent
    with TemporaryDirectory(prefix="huey-lab-", dir=lesson_dir) as directory:
        os.environ["LESSON_QUEUE_DB"] = str(Path(directory) / "queue.db")
        from huey_tasks import export_name, huey

        result = export_name(42)
        print("queued:", huey.pending_count(), flush=True)
        consumer = Path(sys.executable).parent / "huey_consumer"
        with (Path(directory) / "consumer.log").open("w+") as log:
            process = subprocess.Popen(
                [str(consumer), "huey_tasks.huey", "-w", "1", "-k", "thread", "-q"],
                cwd=lesson_dir,
                stdout=log,
                stderr=log,
            )
            try:
                print("result:", result(blocking=True, timeout=10), flush=True)
                print("queued:", huey.pending_count(), flush=True)
            except Exception:
                log.seek(0)
                print(log.read(), file=sys.stderr)
                raise
            finally:
                process.terminate()
                try:
                    process.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()


if __name__ == "__main__":
    main()
