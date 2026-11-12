from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from tempfile import TemporaryDirectory


def count_lines(path: Path) -> int:
    with path.open(encoding="utf-8") as source:
        return sum(1 for _ in source)


def main() -> None:
    with TemporaryDirectory() as directory:
        root = Path(directory)
        (root / "alpha.txt").write_text("one\ntwo\n", encoding="utf-8")
        (root / "beta.txt").write_text("three\n", encoding="utf-8")
        paths = [root / name for name in ["alpha.txt", "missing.txt", "beta.txt"]]
        report: dict[str, str] = {}
        with ThreadPoolExecutor(max_workers=2) as pool:
            jobs = {pool.submit(count_lines, path): path.name for path in paths}
            for future in as_completed(jobs):
                name = jobs[future]
                try:
                    lines = future.result()
                    unit = "line" if lines == 1 else "lines"
                    report[name] = f"{lines} {unit}"
                except FileNotFoundError:
                    report[name] = "missing"
        for name in sorted(report):
            print(f"{name}: {report[name]}")


if __name__ == "__main__":
    main()
