import json
from pathlib import Path

import pytest
from click.testing import CliRunner as ClickRunner
from typer.testing import CliRunner as TyperRunner

from greet_click import main as click_greet
from report import main as report
from toolbox import app

SAMPLE = Path(__file__).with_name("sample.txt")


@pytest.mark.parametrize("times, expected_code", [("1", 0), ("3", 0), ("0", 2), ("4", 2), ("many", 2)])
def test_times_bounds(times: str, expected_code: int) -> None:
    result = TyperRunner().invoke(app, ["greet", "Ada", "--times", times])
    assert result.exit_code == expected_code
    if expected_code == 2:
        assert result.stdout == ""
        assert result.stderr


def test_click_flag() -> None:
    result = ClickRunner().invoke(click_greet, ["Ada", "--loud"])
    assert (result.exit_code, result.stdout) == (0, "HELLO, ADA!\n")


def test_report_json() -> None:
    result = ClickRunner().invoke(report, [str(SAMPLE), "--format", "json"])
    assert result.exit_code == 0
    assert json.loads(result.stdout) == {"lines": 2, "words": 4}


def test_report_reports_bad_utf8(tmp_path: Path) -> None:
    bad = tmp_path / "bad.txt"
    bad.write_bytes(b"\xff\xfe\x00")
    result = ClickRunner().invoke(report, [str(bad)])
    assert result.exit_code == 1
    assert "not valid UTF-8" in result.stderr
