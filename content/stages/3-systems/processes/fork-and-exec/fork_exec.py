"""Fork a child, replace its program, and collect its result."""
import os
import sys


def main() -> None:
    program = (
        "import os, sys; "
        "print('replacement: same child PID:', os.getpid() == int(sys.argv[1])); "
        "print('argument:', sys.argv[2]); "
        "print('mode:', os.environ['LESSON_MODE'])"
    )
    print("parent: launching", flush=True)
    try:
        child_pid = os.fork()
    except OSError as error:
        raise SystemExit(f"fork failed: {error}") from error

    if child_pid == 0:
        argv = [sys.executable, "-I", "-c", program, str(os.getpid()), "quarterly report.txt"]
        try:
            os.execve(sys.executable, argv, {"LESSON_MODE": "report"})
        except OSError:
            os.write(2, b"child: exec failed\n")
            os._exit(127)

    _, status = os.waitpid(child_pid, 0)
    print("parent: child exit:", os.waitstatus_to_exitcode(status))


if __name__ == "__main__":
    main()
