from contracts import Receipt
from orders import checkout


class RecordingWriter:
    def __init__(self) -> None:
        self.seen: list[Receipt] = []

    def render(self, receipt: Receipt) -> str:
        self.seen.append(receipt)
        return "written by fake"


class FailingWriter:
    def render(self, receipt: Receipt) -> str:
        raise RuntimeError("writer unavailable")


def main() -> None:
    writer = RecordingWriter()
    assert checkout(7, 1200, writer) == "written by fake"
    assert writer.seen == [Receipt(7, 1200)]

    try:
        checkout(8, -1, writer)
    except ValueError:
        pass
    else:
        raise AssertionError("negative amount was accepted")
    assert writer.seen == [Receipt(7, 1200)]

    try:
        checkout(9, 0, FailingWriter())
    except RuntimeError as error:
        assert str(error) == "writer unavailable"
    else:
        raise AssertionError("writer failure was hidden")

    print("3 behavior checks passed")


if __name__ == "__main__":
    main()
