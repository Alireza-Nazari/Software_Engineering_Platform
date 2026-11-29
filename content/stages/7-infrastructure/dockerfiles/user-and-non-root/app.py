from pathlib import Path
import sys


def write_report(directory: Path) -> str:
    report = directory / "report.txt"
    report.write_text("ready\n", encoding="utf-8")
    return report.read_text(encoding="utf-8").strip()


if __name__ == "__main__":
    directory = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("/data")
    print(f"report={write_report(directory)}")
