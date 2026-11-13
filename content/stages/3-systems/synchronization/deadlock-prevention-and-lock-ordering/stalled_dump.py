"""Dump a deliberate deadlock, then exit this demonstration process."""
import faulthandler
import os
from threading import Barrier, Lock, Thread
import time


def main() -> None:
    locks = {10: Lock(), 20: Lock()}
    first_locks_held = Barrier(3, timeout=5)

    def transfer_source_first(source: int, destination: int) -> None:
        with locks[source]:
            first_locks_held.wait()
            locks[destination].acquire()  # Deliberately blocked forever.
            try:
                raise AssertionError("the second lock cannot be available")
            finally:
                locks[destination].release()

    for source, destination in ((10, 20), (20, 10)):
        Thread(
            target=transfer_source_first,
            args=(source, destination),
            daemon=True,
        ).start()
    first_locks_held.wait()
    faulthandler.dump_traceback_later(1)
    time.sleep(2)  # Allow the watchdog to write the dump before exiting.
    os._exit(0)  # This throwaway process deliberately skips normal cleanup.


if __name__ == "__main__":
    main()
