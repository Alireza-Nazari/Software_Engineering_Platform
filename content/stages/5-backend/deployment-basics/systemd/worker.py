"""A small foreground worker for the systemd lesson; opens no network ports."""

import argparse
import os
import signal
import time
from types import FrameType


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--ticks", type=int, default=0)
    parser.add_argument("--fail-at", type=int, default=0)
    args = parser.parse_args()
    stopping = False

    def request_stop(signum: int, frame: FrameType | None) -> None:
        nonlocal stopping
        stopping = True

    signal.signal(signal.SIGTERM, request_stop)
    signal.signal(signal.SIGINT, request_stop)
    label = os.environ.get("WORKER_LABEL", "demo")
    tick = 0
    while not stopping:
        tick += 1
        print(f"label={label} tick={tick}", flush=True)
        if tick == args.fail_at:
            print("simulated failure", flush=True)
            return 1
        if args.ticks > 0 and tick >= args.ticks:
            break
        time.sleep(1)
    print("clean exit", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
