from contracts import TextSink


def export_total(quantities: list[int], sink: TextSink) -> None:
    sink.write(f"total={sum(quantities)}\n")
