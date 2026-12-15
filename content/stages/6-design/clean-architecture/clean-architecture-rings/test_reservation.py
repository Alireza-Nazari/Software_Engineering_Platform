"""Boundary regression checks; run with python3 -B test_reservation.py."""

from collections.abc import Callable

from adapters import MemoryStock, handle, present
from entities import ReservationError, Stock
from use_cases import ReserveRequest, ReserveResult, ReserveStock


class RecordingStore(MemoryStock):
    def __init__(self) -> None:
        super().__init__([Stock("PEN", 5)])
        self.events: list[str] = []

    def get(self, sku: str) -> Stock | None:
        self.events.append("get")
        return super().get(sku)

    def save(self, stock: Stock) -> None:
        self.events.append("save")
        super().save(stock)


class UnavailableStore(RecordingStore):
    def save(self, stock: Stock) -> None:
        self.events.append("save")
        raise OSError("storage unavailable")


def test_success_sequence() -> None:
    store = RecordingStore()
    result = ReserveStock(store).execute(ReserveRequest("PEN", 2))
    assert result == ReserveResult("PEN", 3)
    assert store.events == ["get", "save"]
    assert store.get("PEN") == Stock("PEN", 3)


def test_direct_refusals_do_not_save() -> None:
    for quantity in (0, -2, 6):
        store = RecordingStore()
        try:
            ReserveStock(store).execute(ReserveRequest("PEN", quantity))
        except ReservationError:
            pass
        else:
            raise AssertionError(f"accepted invalid quantity: {quantity}")
        assert store.events == ["get"]
        assert store.get("PEN") == Stock("PEN", 5)


def test_controller_reports_refusal() -> None:
    store = RecordingStore()
    assert handle("PEN", "6", ReserveStock(store)) == "ERROR not enough stock"
    assert store.events == ["get"]
    assert store.get("PEN") == Stock("PEN", 5)


def test_malformed_input_stops_at_controller() -> None:
    store = RecordingStore()
    assert handle("PEN", "two", ReserveStock(store)) == "ERROR quantity must be an integer"
    assert store.events == []


def test_unknown_product_does_not_save() -> None:
    store = RecordingStore()
    assert handle("ERASER", "1", ReserveStock(store)) == "ERROR unknown product"
    assert store.events == ["get"]


def test_save_failure_is_not_reported_as_success() -> None:
    store = UnavailableStore()
    try:
        handle("PEN", "2", ReserveStock(store))
    except OSError as error:
        assert str(error) == "storage unavailable"
    else:
        raise AssertionError("storage failure was hidden")
    assert store.events == ["get", "save"]
    assert store.get("PEN") == Stock("PEN", 5)


def test_presenter_preserves_zero() -> None:
    result = ReserveResult("PEN", 0)
    assert present(result) == "RESERVED PEN remaining=0"
    assert result == ReserveResult("PEN", 0)


def test_saved_state_drives_next_request() -> None:
    store = RecordingStore()
    use_case = ReserveStock(store)
    assert handle("PEN", "2", use_case) == "RESERVED PEN remaining=3"
    assert handle("PEN", "4", use_case) == "ERROR not enough stock"
    assert handle("PEN", "3", use_case) == "RESERVED PEN remaining=0"
    assert store.get("PEN") == Stock("PEN", 0)


def main() -> None:
    checks: tuple[Callable[[], None], ...] = (
        test_success_sequence,
        test_direct_refusals_do_not_save,
        test_controller_reports_refusal,
        test_malformed_input_stops_at_controller,
        test_unknown_product_does_not_save,
        test_save_failure_is_not_reported_as_success,
        test_presenter_preserves_zero,
        test_saved_state_drives_next_request,
    )
    for check in checks:
        check()
    print(f"{len(checks)} regression checks passed")


if __name__ == "__main__":
    main()
