"""Terminal-only integration check: intentionally wait for a worker result."""

from tasks import build_report


def main() -> None:
    result = build_report.delay("r-42", [1200, 800, 500])
    print("Task ID present:", bool(result.id))
    print(result.get(timeout=10))
    result.forget()


if __name__ == "__main__":
    main()
