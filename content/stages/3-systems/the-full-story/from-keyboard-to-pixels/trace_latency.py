"""Analyze a synthetic input-to-presentation trace; no hardware access needed."""


def intervals(marks: dict[str, int]) -> dict[str, int]:
    order = ["input", "handler_start", "handler_end", "frame_ready", "presented"]
    times = [marks[name] for name in order]
    if any(right < left for left, right in zip(times, times[1:])):
        raise ValueError("milestones must be ordered")
    return {
        "input queue": times[1] - times[0],
        "handler": times[2] - times[1],
        "rendering": times[3] - times[2],
        "presentation wait": times[4] - times[3],
    }


def main() -> None:
    marks = {"input": 3, "handler_start": 31, "handler_end": 35,
             "frame_ready": 42, "presented": 50}
    parts = intervals(marks)
    for name, duration in parts.items():
        print(f"{name}: {duration} ms")
    total = marks["presented"] - marks["input"]
    assert sum(parts.values()) == total
    largest = max(parts, key=lambda name: parts[name])
    print(f"total: {total} ms")
    print("largest interval:", largest)


if __name__ == "__main__":
    main()
