"""Run from this directory or pass this file's path to python3 -B."""

from contextlib import redirect_stdout
from io import StringIO

from report import BannerReport, PlainReport, Report


class RecordingReport(Report):
    def __init__(self) -> None:
        self.events: list[str] = []

    def _render(self, title: str) -> str:
        self.events.append(f"render:{title}")
        return f"<{title}>"

    def _after_build(self, text: str) -> None:
        self.events.append(f"after:{text}")


def test_formats() -> None:
    assert PlainReport().build("  Notes  ") == "Notes"
    captured = StringIO()
    with redirect_stdout(captured):
        assert BannerReport().build("  Notes  ") == "[Notes]"
    assert captured.getvalue() == "built: [Notes]\n"


def test_blank_stops_before_extensions() -> None:
    for report in (PlainReport(), BannerReport(), RecordingReport()):
        for title in ("", " \t\n", "\u2003"):
            captured = StringIO()
            with redirect_stdout(captured):
                try:
                    report.build(title)
                except ValueError as error:
                    assert str(error) == "title is blank"
                else:
                    raise AssertionError("blank title was accepted")
            assert captured.getvalue() == ""
            if isinstance(report, RecordingReport):
                assert report.events == []


def test_order_and_separate_calls() -> None:
    report = RecordingReport()
    other = RecordingReport()
    assert report.build(" one ") == "<one>"
    assert report.build("two") == "<two>"
    assert report.events == [
        "render:one", "after:<one>", "render:two", "after:<two>"
    ]
    assert other.events == []


def test_render_failure_skips_hook() -> None:
    class BrokenRender(RecordingReport):
        def _render(self, title: str) -> str:
            self.events.append("render failed")
            raise RuntimeError("renderer unavailable")

    report = BrokenRender()
    try:
        report.build("Notes")
    except RuntimeError as error:
        assert str(error) == "renderer unavailable"
    else:
        raise AssertionError("render failure was swallowed")
    assert report.events == ["render failed"]


def test_hook_failure_preserves_earlier_effect() -> None:
    class BrokenHook(RecordingReport):
        def _after_build(self, text: str) -> None:
            super()._after_build(text)
            raise RuntimeError("hook failed")

    report = BrokenHook()
    try:
        report.build("Notes")
    except RuntimeError as error:
        assert str(error) == "hook failed"
    else:
        raise AssertionError("hook failure was swallowed")
    assert report.events == ["render:Notes", "after:<Notes>"]


def test_incomplete_report_is_abstract() -> None:
    class Incomplete(Report):
        pass

    class InheritedFormat(PlainReport):
        pass

    try:
        Report()  # type: ignore[abstract]  # Deliberately test the runtime check.
    except TypeError:
        pass
    else:
        raise AssertionError("an abstract report was instantiated")
    try:
        Incomplete()  # type: ignore[abstract]  # A missing override stays abstract.
    except TypeError:
        pass
    else:
        raise AssertionError("an incomplete subclass was instantiated")
    assert InheritedFormat().build("  Notes  ") == "Notes"


if __name__ == "__main__":
    checks = (
        test_formats,
        test_blank_stops_before_extensions,
        test_order_and_separate_calls,
        test_render_failure_skips_hook,
        test_hook_failure_preserves_earlier_effect,
        test_incomplete_report_is_abstract,
    )
    for check in checks:
        check()
    print(f"report checks passed: {len(checks)}")
