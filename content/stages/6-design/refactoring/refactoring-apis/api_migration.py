"""Run with Python 3.13: python3 -B api_migration.py."""

from dataclasses import dataclass


def original_quote_and_record(
    length_cm: int, width_cm: int, express: bool, records: list[int]
) -> int:
    """Comparison baseline, kept here to verify the migration."""
    if length_cm <= 0 or width_cm <= 0:
        raise ValueError("dimensions must be positive")
    base_cents = 2 * length_cm + width_cm
    if express:
        total = base_cents + 250
    else:
        total = base_cents + 100
    records.append(total)
    return total


@dataclass(frozen=True)
class Parcel:
    length_cm: int
    width_cm: int


class Pricing:
    def __init__(self, parcel: Parcel) -> None:
        self.parcel = parcel

    def base_cents(self) -> int:
        if self.parcel.length_cm <= 0 or self.parcel.width_cm <= 0:
            raise ValueError("dimensions must be positive")
        return 2 * self.parcel.length_cm + self.parcel.width_cm

    def _quote(self, *, handling_cents: int) -> int:
        return self.base_cents() + handling_cents

    def standard_quote(self) -> int:
        return self._quote(handling_cents=100)

    def express_quote(self) -> int:
        return self._quote(handling_cents=250)


def record_quote(total_cents: int, records: list[int]) -> None:
    records.append(total_cents)


def quote_and_record(
    length_cm: int, width_cm: int, express: bool, records: list[int]
) -> int:
    """Compatibility wrapper: preserve the old signature, order, and effect."""
    pricing = Pricing(Parcel(length_cm, width_cm))
    total = pricing.express_quote() if express else pricing.standard_quote()
    record_quote(total, records)
    return total


def verify_migration() -> None:
    cases = 0
    for length_cm, width_cm in ((1, 1), (30, 20), (20, 30)):
        for express in (False, True):
            for history in ([], [42]):
                before = list(history)
                after = list(history)
                old_total = original_quote_and_record(
                    length_cm, width_cm, express, before
                )
                new_total = quote_and_record(length_cm, width_cm, express, after)
                expected = 2 * length_cm + width_cm + (250 if express else 100)
                assert old_total == new_total == expected
                assert before == after == history + [expected]
                cases += 1
    print(f"Equivalent valid calls: {cases}")

    for length_cm, width_cm in ((0, 20), (30, 0), (-1, 20), (30, -1)):
        for express in (False, True):
            for operation in (original_quote_and_record, quote_and_record):
                records = [42]
                try:
                    operation(length_cm, width_cm, express, records)
                except ValueError as error:
                    assert str(error) == "dimensions must be positive"
                else:
                    raise AssertionError("invalid dimensions were accepted")
                assert records == [42]
    print("Invalid dimensions: same error, no new records")

    pricing = Pricing(Parcel(30, 20))
    standard = pricing.standard_quote()
    express_total = pricing.express_quote()
    assert standard == pricing.standard_quote() == 180
    assert express_total == pricing.express_quote() == 330
    assert pricing.parcel == Parcel(30, 20)
    print(f"Preview: {standard} {express_total}")

    records = []
    record_quote(standard, records)
    assert records == [180]
    print(f"Recorded once: {records}")


if __name__ == "__main__":
    verify_migration()
