"""Run with python3 fork_basics.py in a fresh, single-threaded terminal process."""
import os
import sys


def main() -> None:
    values = [10]
    parent_pid = os.getpid()
    sys.stdout.flush()
    try:
        child_pid = os.fork()
    except OSError as error:
        raise SystemExit(f"fork failed: {error}") from error

    if child_pid == 0:
        values.append(20)
        print("child: fork returned zero", flush=True)
        print("child: new PID:", os.getpid() != parent_pid, flush=True)
        print("child values:", values, flush=True)
        os._exit(0)

    waited_pid, status = os.waitpid(child_pid, 0)
    print("parent: waited for child:", waited_pid == child_pid)
    print("parent values:", values)
    print("child exit:", os.waitstatus_to_exitcode(status))


if __name__ == "__main__":
    main()
