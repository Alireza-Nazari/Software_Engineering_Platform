"""Show child-process inheritance using only a nonsecret demonstration value."""

import os
import subprocess
import sys
from unittest.mock import patch


def main() -> None:
    child_code = (
        'import os\n'
        'print("child received:", os.environ["ACADEMY_COLOR"])\n'
        'os.environ["ACADEMY_COLOR"] = "green"\n'
        'print("child changed:", os.environ["ACADEMY_COLOR"])\n'
    )
    with patch.dict(os.environ, {"ACADEMY_COLOR": "blue"}):
        child = subprocess.run(
            [sys.executable, "-c", child_code],
            check=True,
            capture_output=True,
            text=True,
        )
        print(child.stdout, end="")
        print("parent still:", os.environ["ACADEMY_COLOR"])


if __name__ == "__main__":
    main()
