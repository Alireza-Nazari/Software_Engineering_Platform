from io import StringIO
from types import TracebackType

class CheckedText:
    def __init__(self, text: str) -> None:
        self.text = text
        self.stream: StringIO | None = None

    def __enter__(self) -> StringIO:
        stream = StringIO(self.text)
        self.stream = stream
        try:
            if stream.readline().strip() != "REPORT":
                raise ValueError("missing REPORT marker")
        except BaseException:
            stream.close()
            raise
        return stream

    def __exit__(self, exc_type: type[BaseException] | None,
                 exc_value: BaseException | None,
                 traceback: TracebackType | None) -> None:
        if self.stream is not None:
            self.stream.close()

valid = CheckedText("REPORT\n12\n")
with valid as source:
    print("rows:", int(source.read()))
print("closed after body:", source.closed)

invalid = CheckedText("WRONG\n12\n")
try:
    with invalid:
        print("not reached")
except ValueError as error:
    print(error)
print("closed after failed entry:",
      invalid.stream is not None and invalid.stream.closed)
