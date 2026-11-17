"""Show why a forgotten thread is not a job. Standard library only."""

import subprocess
import sys
import tempfile
from pathlib import Path

CHILD = """
import sqlite3, sys, threading, time
from pathlib import Path

folder = Path(sys.argv[1])
mode = sys.argv[2]
if mode == "thread":
    def render() -> None:
        time.sleep(0.5)  # Slow work still running at exit.
        (folder / "r-17.pdf").write_bytes(b"%PDF-")
    threading.Thread(target=render, daemon=True).start()
else:
    db = sqlite3.connect(folder / "jobs.db")
    db.execute("CREATE TABLE jobs (id TEXT PRIMARY KEY, state TEXT)")
    db.execute("INSERT INTO jobs VALUES ('r-17', 'queued')")
    db.commit()
# The process exits here, as in a deploy or a crash.
"""

def run(mode: str) -> Path:
    folder = Path(tempfile.mkdtemp())
    subprocess.run([sys.executable, "-c", CHILD, str(folder), mode], check=True)
    return folder

folder = run("thread")
print("thread: report file exists:", (folder / "r-17.pdf").exists())
folder = run("row")
print("row: job record survived:", (folder / "jobs.db").exists())
