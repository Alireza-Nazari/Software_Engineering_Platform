"""Launch a bounded report job using the normal application-level interface."""
import subprocess
import sys


def render_report(label: str) -> str:
    program = "import sys; print('report:', sys.argv[1].upper())"
    result = subprocess.run(
        [sys.executable, "-I", "-c", program, label],
        check=True,
        capture_output=True,
        text=True,
        timeout=5,
    )
    return result.stdout.strip()


if __name__ == "__main__":
    print(render_report("quarterly report"))
    print("parent: report collected")
