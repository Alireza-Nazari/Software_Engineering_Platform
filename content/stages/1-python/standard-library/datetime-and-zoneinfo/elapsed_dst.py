from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

zone = ZoneInfo("America/New_York")
start = datetime(2024, 3, 10, 1, 30, tzinfo=zone)
end = datetime(2024, 3, 10, 3, 30, tzinfo=zone)
print("wall:", end - start)
print("elapsed:", end.astimezone(UTC) - start.astimezone(UTC))
print("next local day:", (start + timedelta(days=1)).isoformat())
after_24_hours = (start.astimezone(UTC) + timedelta(hours=24)).astimezone(zone)
print("after 24 hours:", after_24_hours.isoformat())

first = datetime(2024, 11, 3, 1, 30, tzinfo=zone, fold=0)
second = first.replace(fold=1)
print("local equality:", first == second)
print("UTC equality:", first.astimezone(UTC) == second.astimezone(UTC))
