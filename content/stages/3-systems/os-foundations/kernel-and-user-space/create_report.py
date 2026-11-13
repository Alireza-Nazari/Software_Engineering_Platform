from pathlib import Path
from tempfile import TemporaryDirectory

def create_report(path: Path, text: str) -> str:
    try:
        with path.open("x", encoding="utf-8") as report:
            report.write(text)
    except FileExistsError:
        return "already exists"
    return "created"

with TemporaryDirectory(dir=".") as directory:
    path = Path(directory) / "report.txt"
    print(create_report(path, "first report"))
    print(create_report(path, "replacement"))
    print(path.read_text(encoding="utf-8"))
