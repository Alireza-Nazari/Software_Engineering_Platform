"""Small, deterministic report calculation shared by local and worker runs."""


def summarize(report_id: str, amounts: list[int]) -> dict[str, str | int]:
    if not report_id:
        raise ValueError("report_id is required")
    if any(amount < 0 for amount in amounts):
        raise ValueError("amounts must be nonnegative cents")
    return {
        "report_id": report_id,
        "rows": len(amounts),
        "total_cents": sum(amounts),
    }


if __name__ == "__main__":
    print(summarize("r-42", [1200, 800, 500]))
