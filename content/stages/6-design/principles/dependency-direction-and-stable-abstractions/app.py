from io import StringIO

from adapters import StreamSink
from report import export_total


def main() -> None:
    output = StringIO()
    export_total([3, 4], StreamSink(output))
    print(output.getvalue(), end="")


if __name__ == "__main__":
    main()
