"""Compare a failed-exec fallthrough bug with an explicit child exit."""
import os


def launch(fixed: bool) -> None:
    print("fixed" if fixed else "buggy", flush=True)
    try:
        child_pid = os.fork()
    except OSError as error:
        raise SystemExit(f"fork failed: {error}") from error
    if child_pid == 0:
        try:
            # /dev/null is a device, not a directory: this path cannot be executed.
            os.execv("/dev/null/lesson-worker", ["lesson-worker"])
        except OSError:
            print("child: exec failed", flush=True)
            if fixed:
                os._exit(127)
    else:
        os.waitpid(child_pid, 0)

    print("parent-only: continue queue", flush=True)
    if child_pid == 0:
        os._exit(127)


if __name__ == "__main__":
    launch(fixed=False)
    launch(fixed=True)
