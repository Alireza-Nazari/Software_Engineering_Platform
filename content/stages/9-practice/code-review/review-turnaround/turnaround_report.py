"""Reproducible first-response report for the review-turnaround lesson.

Run with Python 3.13. All records are invented. No network access is needed.
"""

from dataclasses import dataclass
from datetime import UTC, datetime
from statistics import median


@dataclass(frozen=True)
class Request:
    name: str
    ready: str
    first_response: str | None


def parse_timestamp(value: str) -> datetime:
    timestamp = datetime.fromisoformat(value)
    if timestamp.utcoffset() is None:
        raise ValueError("timestamps must include a UTC offset")
    return timestamp.astimezone(UTC)


def report(requests: list[Request], observed_at: str) -> list[str]:
    now = parse_timestamp(observed_at)
    completed: list[float] = []
    unanswered = 0
    lines: list[str] = []
    for request in requests:
        ready = parse_timestamp(request.ready)
        if ready > now:
            raise ValueError("ready time is after observation time")
        if request.first_response is None:
            hours = (now - ready).total_seconds() / 3600
            unanswered += 1
            lines.append(f"{request.name} unanswered age: {hours:.1f} h")
        else:
            response = parse_timestamp(request.first_response)
            if not ready <= response <= now:
                raise ValueError("response must be between ready and observation")
            hours = (response - ready).total_seconds() / 3600
            completed.append(hours)
            lines.append(f"{request.name} responded: {hours:.1f} h")
    lines.append(f"completed responses: {len(completed)}")
    if completed:
        lines.append(f"median response hours: {median(completed):.1f}")
    else:
        lines.append("median response hours: unavailable")
    lines.append(f"unanswered requests: {unanswered}")
    return lines


def main() -> None:
    requests = [
        Request("PR-A", "2026-11-09T09:00:00+00:00", "2026-11-09T11:00:00+00:00"),
        Request("PR-B", "2026-11-09T09:00:00+00:00", "2026-11-10T11:00:00+00:00"),
        Request("PR-C", "2026-11-08T09:00:00+00:00", None),
    ]
    print("\n".join(report(requests, "2026-11-10T13:00:00+00:00")))


if __name__ == "__main__":
    main()
