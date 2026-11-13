import json
import sys
from pathlib import Path


def slow_orders(path: Path) -> list[str]:
    found: list[str] = []
    with path.open(encoding="utf-8") as source:
        for line in source:
            record = json.loads(line)
            if not isinstance(record, dict):
                raise ValueError("each line must contain a JSON object")
            if record.get("event") != "order_completed":
                continue
            duration = record.get("duration_ms")
            order_id = record.get("order_id")
            if type(duration) is not int or not isinstance(order_id, str):
                raise ValueError("invalid order_completed fields")
            if duration >= 50:
                found.append(order_id)
    return found


if __name__ == "__main__":
    print("Slow orders:", ", ".join(slow_orders(Path(sys.argv[1]))))
