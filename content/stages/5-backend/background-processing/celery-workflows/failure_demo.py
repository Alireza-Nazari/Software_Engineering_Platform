"""Verify a chord's failure result and an unaffected sibling task."""

from celery import chord
from celery.exceptions import ChordError

from workflows import fail_partition, make_report, subtotal


def main() -> None:
    result = chord(
        [subtotal.s([3, 4]), fail_partition.s("west")],
        make_report.s("daily"),
    ).apply_async()
    failure = result.get(timeout=30, propagate=False)
    assert isinstance(failure, ChordError)
    assert result.parent is not None
    sibling = result.parent.results[0].get(timeout=30)
    assert sibling == 7
    print("body:", result.state, type(failure).__name__)
    print("successful sibling:", sibling)


if __name__ == "__main__":
    main()
