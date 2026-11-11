"""A repeatable workload for the cProfile lesson (Python 3.13)."""

import sys


def make_words() -> list[str]:
    return [f"item-{index:03d}" for index in range(400)] * 100


def report_slow(words: list[str]) -> dict[str, int]:
    return {word: words.count(word) for word in sorted(set(words))}


def report_fast(words: list[str]) -> dict[str, int]:
    counts: dict[str, int] = {}
    for word in words:
        counts[word] = counts.get(word, 0) + 1
    return {word: counts[word] for word in sorted(counts)}


def main(mode: str) -> None:
    words = make_words()
    if mode == "slow":
        counts = report_slow(words)
    elif mode == "fast":
        counts = report_fast(words)
    else:
        raise ValueError("mode must be slow or fast")
    print(f"distinct={len(counts)} total={sum(counts.values())}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "slow")
