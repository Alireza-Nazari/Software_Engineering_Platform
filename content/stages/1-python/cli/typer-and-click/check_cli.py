from pathlib import Path

from click.testing import CliRunner as ClickRunner
from typer.testing import CliRunner as TyperRunner

from greet_click import main as click_greet
from report import main as report
from toolbox import app


def main() -> None:
    typer_runner = TyperRunner()
    good = typer_runner.invoke(app, ["greet", "Ada", "--times", "2"])
    bad = typer_runner.invoke(app, ["greet", "Ada", "--times", "0"])
    help_result = typer_runner.invoke(app, ["greet", "--help"])
    assert good.exit_code == 0
    assert good.stdout == "Hello, Ada!\nHello, Ada!\n"
    assert bad.exit_code == 2
    assert bad.stdout == ""
    assert "--times" in bad.stderr
    assert help_result.exit_code == 0
    assert "--times" in help_result.stdout
    print(f"Typer: success={good.exit_code}, invalid={bad.exit_code}, help={help_result.exit_code}")

    click_runner = ClickRunner()
    loud = click_runner.invoke(click_greet, ["Ada", "--loud"])
    assert loud.exit_code == 0
    assert loud.stdout == "HELLO, ADA!\n"
    source = Path(__file__).with_name("sample.txt")
    result = click_runner.invoke(report, [str(source), "--format", "json"])
    assert result.exit_code == 0
    assert result.stdout == '{"lines": 2, "words": 4}\n'
    print("Click: flag and JSON checks passed")


if __name__ == "__main__":
    main()
