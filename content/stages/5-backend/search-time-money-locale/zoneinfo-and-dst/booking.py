"""Run with Python 3.11+ and IANA data: python3 -B booking.py."""

from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from typing import Literal
from zoneinfo import ZoneInfo


def local_candidates(wall: datetime, zone: ZoneInfo) -> list[datetime]:
    """Return sorted, distinct UTC instants matching the requested wall fields."""
    if wall.tzinfo is not None:
        raise ValueError("expected wall time without tzinfo")
    instants: set[datetime] = set()
    for fold in (0, 1):
        proposed = wall.replace(tzinfo=zone, fold=fold)
        instant = proposed.astimezone(UTC)
        returned = instant.astimezone(zone)
        if returned.replace(tzinfo=None) == wall:
            instants.add(instant)
    return sorted(instants)


def choose_instant(
    candidates: list[datetime],
    occurrence: Literal["earlier", "later"] | None = None,
) -> datetime:
    """Choose from the resolver's sorted UTC results; choice is prevalidated."""
    if not candidates:
        raise ValueError("local time does not exist")
    if len(candidates) == 1:
        return candidates[0]
    if occurrence is None:
        raise ValueError("choose earlier or later")
    return candidates[0] if occurrence == "earlier" else candidates[-1]


def book(
    wall: datetime,
    zone_key: str,
    occurrence: Literal["earlier", "later"] | None = None,
) -> datetime:
    """Resolve a booking; malformed or missing zone keys propagate as errors."""
    return choose_instant(local_candidates(wall, ZoneInfo(zone_key)), occurrence)


def expect_value_error(action: Callable[[], object], message: str) -> None:
    try:
        action()
    except ValueError as error:
        assert str(error) == message
    else:
        raise AssertionError(f"expected ValueError: {message}")


def test_gap_and_boundaries() -> None:
    zone = ZoneInfo("America/New_York")
    assert local_candidates(datetime(2024, 3, 10, 2, 30), zone) == []
    assert local_candidates(datetime(2024, 3, 10, 1, 59), zone) == [
        datetime(2024, 3, 10, 6, 59, tzinfo=UTC)
    ]
    assert local_candidates(datetime(2024, 3, 10, 3), zone) == [
        datetime(2024, 3, 10, 7, tzinfo=UTC)
    ]


def test_ordinary_input_is_deduplicated() -> None:
    zone = ZoneInfo("America/New_York")
    expected = [datetime(2024, 7, 1, 13, tzinfo=UTC)]
    assert local_candidates(datetime(2024, 7, 1, 9), zone) == expected
    assert local_candidates(datetime(2024, 7, 1, 9, fold=1), zone) == expected


def test_fold_keeps_both_instants() -> None:
    zone = ZoneInfo("America/New_York")
    values = local_candidates(datetime(2024, 11, 3, 1, 30), zone)
    assert values == [
        datetime(2024, 11, 3, 5, 30, tzinfo=UTC),
        datetime(2024, 11, 3, 6, 30, tzinfo=UTC),
    ]
    assert [value.astimezone(zone).fold for value in values] == [0, 1]


def test_half_hour_transition() -> None:
    zone = ZoneInfo("Australia/Lord_Howe")
    values = local_candidates(datetime(2024, 4, 7, 1, 45), zone)
    assert values == [
        datetime(2024, 4, 6, 14, 45, tzinfo=UTC),
        datetime(2024, 4, 6, 15, 15, tzinfo=UTC),
    ]
    assert values[1] - values[0] == timedelta(minutes=30)
    assert local_candidates(datetime(2024, 10, 6, 2, 15), zone) == []


def test_nonseasonal_zone() -> None:
    zone = ZoneInfo("Asia/Kolkata")
    assert local_candidates(datetime(2024, 3, 10, 2, 30), zone) == [
        datetime(2024, 3, 9, 21, tzinfo=UTC)
    ]


def test_aware_input_is_rejected() -> None:
    expect_value_error(
        lambda: local_candidates(
            datetime(2024, 7, 1, 9, tzinfo=UTC), ZoneInfo("America/New_York")
        ),
        "expected wall time without tzinfo",
    )


def test_booking_policy() -> None:
    key = "America/New_York"
    repeated = datetime(2024, 11, 3, 1, 30)
    expect_value_error(
        lambda: book(datetime(2024, 3, 10, 2, 30), key),
        "local time does not exist",
    )
    expect_value_error(lambda: book(repeated, key), "choose earlier or later")
    assert book(repeated, key, "earlier") == datetime(2024, 11, 3, 5, 30, tzinfo=UTC)
    assert book(repeated, key, "later") == datetime(2024, 11, 3, 6, 30, tzinfo=UTC)
    assert book(datetime(2024, 7, 1, 9), key) == datetime(2024, 7, 1, 13, tzinfo=UTC)


def main() -> None:
    key = "America/New_York"
    for label, wall in (
        ("gap", datetime(2024, 3, 10, 2, 30)),
        ("fold", datetime(2024, 11, 3, 1, 30)),
    ):
        try:
            book(wall, key)
        except ValueError as error:
            print(f"{label}: {error}")
    later = book(datetime(2024, 11, 3, 1, 30), key, "later")
    print("later:", later.isoformat())
    for check in (
        test_gap_and_boundaries,
        test_ordinary_input_is_deduplicated,
        test_fold_keeps_both_instants,
        test_half_hour_transition,
        test_nonseasonal_zone,
        test_aware_input_is_rejected,
        test_booking_policy,
    ):
        check()
    print("regression checks passed")


if __name__ == "__main__":
    main()
