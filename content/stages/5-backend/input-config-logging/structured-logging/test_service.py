import json

import pytest
import structlog
from structlog.testing import capture_logs

import service


def test_emitted_lines_are_typed_json(capsys: pytest.CaptureFixture[str]) -> None:
    service.main()
    lines = capsys.readouterr().out.splitlines()
    records = [json.loads(line) for line in lines]
    assert len(records) == 3
    for record in records:
        assert isinstance(record, dict)
        assert type(record["schema_version"]) is int
        assert record["service"] == "checkout"
    done = [r for r in records if r["event"] == "order_completed"]
    assert [type(r["duration_ms"]) for r in done] == [int, int]


def test_events_before_rendering() -> None:
    with capture_logs() as events:
        structlog.get_logger().info("order_completed", order_id="o-17")
    assert events == [
        {"event": "order_completed", "order_id": "o-17", "log_level": "info"}
    ]
