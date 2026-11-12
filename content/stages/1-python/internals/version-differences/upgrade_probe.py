import sys
from io import BytesIO, TextIOWrapper


def check_upgrade() -> None:
    if sys.version_info < (3, 11):
        raise RuntimeError("This example requires Python 3.11 or later")

    import tomllib

    settings = tomllib.loads('retries = 2\nlabel = "café"\n')
    assert settings == {"retries": 2, "label": "café"}
    with TextIOWrapper(BytesIO(b"caf\xc3\xa9\n"), encoding="utf-8") as stream:
        assert stream.read() == "café\n"
    print("migration smoke checks passed")


check_upgrade()
