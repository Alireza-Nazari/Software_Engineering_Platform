"""Compare the two python-dotenv APIs without reading real credentials."""

import os
from io import StringIO
from unittest.mock import patch

from dotenv import dotenv_values, load_dotenv


def main() -> None:
    source = "ACADEMY_PORT=8000\nACADEMY_DEBUG=false\nEMPTY=\nBARE\n"
    parsed = dotenv_values(stream=StringIO(source), interpolate=False)
    print("parsed:", parsed["ACADEMY_PORT"], repr(parsed["EMPTY"]), parsed["BARE"])

    # A temporary process environment keeps the demonstration repeatable.
    with patch.dict(os.environ, {"ACADEMY_PORT": "9000"}, clear=True):
        print("before:", os.environ["ACADEMY_PORT"])
        load_dotenv(stream=StringIO(source), override=False, interpolate=False)
        print("preserved:", os.environ["ACADEMY_PORT"])
        print("debug text:", os.environ["ACADEMY_DEBUG"])
        load_dotenv(stream=StringIO(source), override=True, interpolate=False)
        print("replaced:", os.environ["ACADEMY_PORT"])


if __name__ == "__main__":
    main()
