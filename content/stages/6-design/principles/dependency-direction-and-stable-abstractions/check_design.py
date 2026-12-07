import ast
from io import StringIO
from pathlib import Path

ALLOWED: dict[str, set[str]] = {
    "contracts": {"abc", "typing"},
    "report": {"contracts"},
    "adapters": {"contracts", "typing"},
    "app": {"adapters", "report", "io"},
}


def forbidden(source: str, allowed: set[str]) -> list[str]:
    found: set[str] = set()
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Import):
            found.update(alias.name.split(".")[0] for alias in node.names)
        elif isinstance(node, ast.ImportFrom):
            if node.level:
                found.add("<relative import>")
            elif node.module:
                found.add(node.module.split(".")[0])
    return sorted(found - allowed)


class RecordingSink:
    def __init__(self) -> None:
        self.messages: list[str] = []

    def write(self, text: str) -> None:
        self.messages.append(text)


class PartialStream(StringIO):
    def write(self, text: str, /) -> int:
        return super().write(text[:1])


class FailingStream(StringIO):
    def write(self, text: str, /) -> int:
        raise OSError("destination unavailable")


def main() -> None:
    root = Path(__file__).resolve().parent
    for module, allowed in ALLOWED.items():
        source = (root / f"{module}.py").read_text(encoding="utf-8")
        bad = forbidden(source, allowed)
        if bad:
            raise AssertionError(f"{module}: forbidden imports {bad}")
    print("import boundaries: OK")

    # Load application code only after checking its source imports.
    from adapters import StreamSink
    from report import export_total

    sink = RecordingSink()
    quantities = [3, 4]
    export_total(quantities, sink)
    export_total([], sink)
    export_total([-2, 1], sink)
    assert quantities == [3, 4]
    assert sink.messages == ["total=7\n", "total=0\n", "total=-1\n"]
    print("alternate sink: OK")

    output = StringIO()
    export_total([3, 4], StreamSink(output))
    assert output.getvalue() == "total=7\n"
    StreamSink(output).write("")
    assert output.getvalue() == "total=7\n"
    partial = PartialStream()
    cases = [
        (partial, "incomplete text write"),
        (FailingStream(), "destination unavailable"),
    ]
    for stream, message in cases:
        try:
            export_total([3, 4], StreamSink(stream))
        except OSError as error:
            assert str(error) == message
        else:
            raise AssertionError("write failure was hidden")
    assert partial.getvalue() == "t"
    print("stream success and failures: OK")

    assert forbidden("from adapters import StreamSink", {"contracts"}) == [
        "adapters"
    ]
    assert forbidden(
        "def export():\n    import adapters\n", {"contracts"}
    ) == ["adapters"]
    print("forbidden-import detector: OK")


if __name__ == "__main__":
    main()
