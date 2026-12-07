"""Offline entry-point lab. Run with an existing scratch directory as argv[1]."""

from collections.abc import Callable, Iterable, Mapping
from importlib.metadata import EntryPoint, entry_points
from pathlib import Path
from types import MappingProxyType
from typing import cast
import sys

GROUP = "seacademy.report_exporters.v1"
type Exporter = Callable[[list[str]], str]


def load_registry(
    candidates: Iterable[EntryPoint], enabled: set[str]
) -> Mapping[str, Exporter]:
    """Reject ambiguous configuration before loading any selected plugin."""
    selected: dict[str, EntryPoint] = {}
    for point in candidates:
        if point.group != GROUP or point.name not in enabled:
            continue
        if point.name in selected:
            raise ValueError(f"duplicate exporter: {point.name}")
        selected[point.name] = point

    missing = enabled - selected.keys()
    if missing:
        raise ValueError(f"missing exporters: {', '.join(sorted(missing))}")

    loaded: dict[str, Exporter] = {}
    for name in sorted(selected):
        point = selected[name]
        try:
            target: object = point.load()
        except Exception as error:
            raise RuntimeError(f"cannot load {name}: {point.value}") from error
        if not callable(target):
            raise TypeError(f"exporter is not callable: {name}")
        # cast tells the type checker our assumption; it performs no runtime check.
        loaded[name] = cast(Exporter, target)
    return MappingProxyType(loaded)


def render(registry: Mapping[str, Exporter], name: str, rows: list[str]) -> str:
    try:
        exporter = registry[name]
    except KeyError:
        raise ValueError(f"unknown exporter: {name}") from None
    try:
        result: object = exporter(list(rows))
    except Exception as error:
        raise RuntimeError(f"exporter failed: {name}") from error
    if not isinstance(result, str):
        raise TypeError(f"exporter must return str: {name}")
    return result


def prepare_fixture(scratch: Path) -> Path:
    """Model installed files; no installer, build, download, or package index."""
    installed = scratch / "plugin-fixture"
    installed.mkdir()  # Refuse to overwrite an existing fixture.
    (installed / "sea_report_csv.py").write_text(
        'import csv\n'
        'import io\n'
        '\n'
        'print("import: sea_report_csv")\n'
        '\n'
        'def export(rows: list[str]) -> str:\n'
        '    output = io.StringIO(newline="")\n'
        '    csv.writer(output, lineterminator="\\n").writerow(rows)\n'
        '    return output.getvalue()\n',
        encoding="utf-8",
    )
    metadata = installed / "sea_report_csv-1.0.dist-info"
    metadata.mkdir()
    (metadata / "METADATA").write_text(
        "Metadata-Version: 2.1\nName: sea-report-csv\nVersion: 1.0\n",
        encoding="utf-8",
    )
    (metadata / "entry_points.txt").write_text(
        f"[{GROUP}]\ncsv = sea_report_csv:export\n"
        "disabled = unavailable_plugin:export\n",
        encoding="utf-8",
    )
    return installed


def main(scratch: Path) -> None:
    installed = prepare_fixture(scratch)
    sys.path.insert(0, str(installed))
    try:
        points = entry_points(group=GROUP)
        print("discovered:", ", ".join(sorted(point.name for point in points)))
        print("imported before load:", "sea_report_csv" in sys.modules)
        registry = load_registry(points, {"csv"})
        print("enabled:", ", ".join(sorted(registry)))
        print(render(registry, "csv", ["Ada", "Lin, Jr."]), end="")
        try:
            render(registry, "xml", ["Ada"])
        except ValueError as error:
            print("missing:", error)
    finally:
        sys.path.remove(str(installed))
        sys.modules.pop("sea_report_csv", None)


if __name__ == "__main__":
    if len(sys.argv) != 2 or not Path(sys.argv[1]).is_dir():
        raise SystemExit("usage: python3 -I -S -B entry_point_lab.py EXISTING_SCRATCH_DIR")
    main(Path(sys.argv[1]).resolve())
