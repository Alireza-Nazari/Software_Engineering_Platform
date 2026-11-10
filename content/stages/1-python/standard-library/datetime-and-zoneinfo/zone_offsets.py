from datetime import UTC, datetime
from zoneinfo import ZoneInfo

new_york = ZoneInfo("America/New_York")
for month in (1, 7):
    local = datetime(2024, month, 15, 9, tzinfo=new_york)
    print(local.isoformat(), local.astimezone(UTC).isoformat())

for hour in (5, 6):
    instant = datetime(2024, 11, 3, hour, 30, tzinfo=UTC)
    local = instant.astimezone(new_york)
    print(local.isoformat(), "fold =", local.fold)
