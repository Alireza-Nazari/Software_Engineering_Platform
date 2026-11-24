import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

SUITES = ["test_queue.py", "test_queue_properties.py"]
MUTANTS = [
    (
        "stale tail",
        "        if self._head is None:\n            self._tail = None\n",
        "",
    ),
    ("size never decremented", "self._size -= 1", "pass"),
    ("size never incremented", "self._size += 1", "pass"),
    ("tail not updated", "        self._tail = node\n", ""),
    ("wrong exception type", 'raise IndexError("empty queue")', 'raise ValueError("empty queue")'),
]


def run_suites(folder: Path) -> list[str]:
    """Return the names of the suites that failed in this folder."""
    failed = []
    for suite in SUITES:
        result = subprocess.run(
            [sys.executable, "-B", suite], cwd=folder, capture_output=True
        )
        if result.returncode != 0:
            failed.append(suite)
    return failed


def main() -> None:
    here = Path(__file__).parent
    source = (here / "linked_queue.py").read_text()
    for name, old, new in MUTANTS:
        assert source.count(old) == 1, f"pattern for {name!r} is not unique"
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            for suite in SUITES:
                shutil.copy(here / suite, folder / suite)
            (folder / "linked_queue.py").write_text(source.replace(old, new))
            failed = run_suites(folder)
        verdict = "killed by " + ", ".join(failed) if failed else "SURVIVED"
        print(f"{name:24} {verdict}")


if __name__ == "__main__":
    main()
