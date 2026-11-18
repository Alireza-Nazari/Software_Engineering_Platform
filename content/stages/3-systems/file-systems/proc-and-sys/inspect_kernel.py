"""Read two Linux kernel attributes, or run a portable fixture demonstration."""

import argparse
from collections.abc import Callable
from pathlib import Path


def parse_fields(text: str) -> dict[str, str]:
    fields: dict[str, str] = {}
    for line in text.splitlines():
        key, separator, value = line.partition(":")
        if separator:
            fields[key.strip()] = value.strip()
    return fields


def observe(path: str, reader: Callable[[str], str]) -> tuple[str, str | None]:
    try:
        return "ok", reader(path)
    except FileNotFoundError:
        return "missing", None
    except PermissionError:
        return "denied", None
    except OSError:
        return "unavailable", None


def read_live(path: str) -> str:
    # A process name can contain non-UTF-8 bytes; numeric fields remain ASCII.
    return Path(path).read_text(encoding="utf-8", errors="replace")


def read_demo(path: str) -> str:
    fixtures = {
        "/proc/self/status": "Name:\tworker\nThreads:\t3\n",
        "/sys/class/net/lo/mtu": "65536\n",
    }
    try:
        return fixtures[path]
    except KeyError:
        raise FileNotFoundError(path) from None


def decimal_value(text: str) -> int:
    value = text.strip()
    if not value.isascii() or not value.isdecimal():
        raise ValueError("expected decimal digits")
    return int(value)


def report(reader: Callable[[str], str]) -> None:
    status, text = observe("/proc/self/status", reader)
    threads: int | str = status
    if text is not None:
        field = parse_fields(text).get("Threads")
        if field is None:
            threads = "unknown"
        else:
            try:
                threads = decimal_value(field)
            except ValueError:
                threads = "invalid"
    print("process threads:", threads)

    status, text = observe("/sys/class/net/lo/mtu", reader)
    if text is None:
        print("loopback MTU:", status)
        return
    try:
        mtu = decimal_value(text)
    except ValueError:
        print("loopback MTU: invalid")
    else:
        print("loopback MTU:", mtu, "bytes")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--demo", action="store_true", help="use synthetic fixtures")
    args = parser.parse_args()
    report(read_demo if args.demo else read_live)


if __name__ == "__main__":
    main()
