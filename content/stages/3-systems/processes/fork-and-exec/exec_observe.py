"""Print ps output for one child before and after it replaces its program."""
import os
import subprocess
import sys


def show(label: str, pid: int) -> None:
    print(label, flush=True)
    subprocess.run(["ps", "-o", "pid=,ppid=,comm=", "-p", str(pid)], check=True)


def main() -> None:
    go_read, go_write = os.pipe()      # parent -> child: "you may exec now"
    done_read, done_write = os.pipe()  # non-inheritable: closes when the child execs
    try:
        child_pid = os.fork()
    except OSError as error:
        raise SystemExit(f"fork failed: {error}") from error

    if child_pid == 0:
        os.read(go_read, 1)
        try:
            os.execv("/bin/sleep", ["sleep", "30"])
        except OSError:
            os._exit(127)

    os.close(done_write)
    print("parent PID:", os.getpid(), flush=True)
    show("before exec:", child_pid)
    os.write(go_write, b"x")
    os.read(done_read, 1)  # returns b"" (end of file) once exec closed the pipe
    show("after exec:", child_pid)
    os.kill(child_pid, 15)
    os.waitpid(child_pid, 0)


if __name__ == "__main__":
    main()
