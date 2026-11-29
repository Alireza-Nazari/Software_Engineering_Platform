"""Run the lesson's regression checks using only Python's standard library."""

from collections.abc import Callable

from construction_demo import (
    Parcel,
    legacy_render_label,
    make_standard_parcel,
    render_label,
)


def test_creation_validation() -> None:
    for create in (lambda code: Parcel(code, "standard"), make_standard_parcel):
        assert create(" P-17 ").tracking == " P-17 "
        try:
            create("")
        except ValueError as error:
            assert str(error) == "tracking required"
        else:
            raise AssertionError("Empty tracking code was accepted")


def test_tracking_interface() -> None:
    parcel = make_standard_parcel("P-17")
    assert not hasattr(parcel, "set_tracking")
    try:
        setattr(parcel, "tracking", "P-99")
    except AttributeError:
        pass
    else:
        raise AssertionError("Public tracking assignment was accepted")
    assert parcel.tracking == "P-17"
    parcel.service = "express"
    assert parcel.service == "express"


def test_factory_freshness() -> None:
    first = make_standard_parcel("P-17")
    second = make_standard_parcel("P-17")
    assert first is not second
    assert type(first) is type(second) is Parcel
    first.service = "express"
    assert second.service == "standard"


def test_success_trace() -> None:
    parcel = make_standard_parcel("P-17")
    old_events: list[str] = ["existing"]
    new_events: list[str] = ["existing"]
    before = legacy_render_label(parcel, old_events)
    after = render_label(parcel, new_events)
    assert before == after == "P-17|STANDARD"
    assert old_events == new_events == ["existing", "start:P-17", "done:P-17"]
    assert parcel.tracking == "P-17"
    assert parcel.service == "standard"


def test_failure_trace() -> None:
    for render in (legacy_render_label, render_label):
        events: list[str] = ["existing"]
        parcel = Parcel("P-18", "express")
        try:
            render(parcel, events)
        except ValueError as error:
            assert str(error) == "unsupported service"
        else:
            raise AssertionError("Unsupported service was accepted")
        assert events == ["existing", "start:P-18"]
        assert parcel.service == "express"


def test_repeated_calls() -> None:
    parcel = make_standard_parcel("P-17")
    events: list[str] = []
    assert render_label(parcel, events) == "P-17|STANDARD"
    assert render_label(parcel, events) == "P-17|STANDARD"
    assert events == ["start:P-17", "done:P-17"] * 2
    independent_events: list[str] = []
    assert render_label(make_standard_parcel("P-19"), independent_events) == "P-19|STANDARD"
    assert independent_events == ["start:P-19", "done:P-19"]
    assert events == ["start:P-17", "done:P-17"] * 2


def main() -> None:
    checks: tuple[Callable[[], None], ...] = (
        test_creation_validation,
        test_tracking_interface,
        test_factory_freshness,
        test_success_trace,
        test_failure_trace,
        test_repeated_calls,
    )
    for check in checks:
        check()
    print(f"{len(checks)} regression checks passed")


if __name__ == "__main__":
    main()
