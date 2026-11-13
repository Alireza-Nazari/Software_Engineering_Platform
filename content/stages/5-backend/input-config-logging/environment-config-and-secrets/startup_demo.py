"""Exercise development, test, production, and startup rejection offline."""

from pathlib import Path
from tempfile import TemporaryDirectory

from config import load_settings


def main() -> None:
    with TemporaryDirectory(dir=Path(__file__).resolve().parent) as directory:
        path = Path(directory) / ".env"
        path.write_text(
            "ACADEMY_PORT=8100\nACADEMY_DEBUG=true\nACADEMY_TOKEN=fake-local\n",
            encoding="utf-8",
        )
        development = load_settings(
            {"ACADEMY_ENV": "development", "ACADEMY_PORT": "8200"}, path
        )
        print("development:", development)

    testing = load_settings({"ACADEMY_ENV": "test", "ACADEMY_TOKEN": "fake-test"})
    print("test:", testing)
    production = load_settings(
        {"ACADEMY_ENV": "production", "ACADEMY_TOKEN": "fake-production"}
    )
    print("production:", production)
    try:
        load_settings({"ACADEMY_ENV": "production"})
    except ValueError as error:
        print("rejected:", error)


if __name__ == "__main__":
    main()
