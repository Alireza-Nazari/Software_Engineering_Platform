"""Replace this Python program with another Python program, without forking."""
import os
import sys


def main() -> None:
    program = (
        "import os, sys; "
        "print('replacement: same PID:', os.getpid() == int(sys.argv[1]))"
    )
    print("original: about to exec", flush=True)
    os.execv(sys.executable, [sys.executable, "-I", "-c", program, str(os.getpid())])
    print("original: after exec")


if __name__ == "__main__":
    main()
