"""Framework-independent response logic; this file is not an HTTP server."""

from kombu.exceptions import OperationalError

from tasks import build_report


def accept_report(
    report_id: str, amounts: list[int]
) -> tuple[int, dict[str, str]]:
    if not report_id or any(amount < 0 for amount in amounts):
        return 400, {"status": "invalid"}
    try:
        result = build_report.delay(report_id, amounts)
    except OperationalError:
        return 503, {"status": "submission_unconfirmed"}
    return 202, {"status": "accepted", "task_id": result.id}


if __name__ == "__main__":
    status, body = accept_report("r-43", [100, 200])
    print("HTTP status:", status)
    print("Job status:", body["status"])
    print("Task ID present:", bool(body.get("task_id")))
