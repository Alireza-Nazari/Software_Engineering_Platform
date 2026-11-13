"""Show a shared file offset and a duplicated output buffer after fork."""
import os
import sys
import tempfile


def shared_offset() -> None:
    with tempfile.TemporaryFile(buffering=0) as handle:
        handle.write(b"abcdef")
        handle.seek(0)
        descriptor = handle.fileno()
        try:
            child_pid = os.fork()
        except OSError as error:
            raise SystemExit(f"fork failed: {error}") from error
        if child_pid == 0:
            print("child read:", os.read(descriptor, 3), flush=True)
            os._exit(0)
        os.waitpid(child_pid, 0)
        print("parent read:", os.read(descriptor, 3), flush=True)


def duplicated_buffer() -> None:
    print("before fork")  # no flush: the text may still sit in this process's buffer
    try:
        child_pid = os.fork()
    except OSError as error:
        raise SystemExit(f"fork failed: {error}") from error
    if child_pid == 0:
        sys.exit(0)  # normal exit flushes the child's copy of the buffer
    os.waitpid(child_pid, 0)
    print("parent: done")


if __name__ == "__main__":
    shared_offset()
    duplicated_buffer()
