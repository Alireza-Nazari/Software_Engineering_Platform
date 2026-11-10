from datetime import UTC, datetime
from zoneinfo import ZoneInfo

def utc_candidates(local: datetime, zone: ZoneInfo) -> list[datetime]:
    if local.tzinfo is not None:
        raise ValueError("supply naive local fields")
    candidates: set[datetime] = set()
    for fold in (0, 1):
        candidate = local.replace(tzinfo=zone, fold=fold).astimezone(UTC)
        restored = candidate.astimezone(zone).replace(tzinfo=None, fold=0)
        if restored == local.replace(fold=0):
            candidates.add(candidate)
    return sorted(candidates)

zone = ZoneInfo("America/New_York")
for local in (
    datetime(2024, 3, 10, 2, 30),
    datetime(2024, 6, 1, 9),
    datetime(2024, 11, 3, 1, 30),
):
    choices = utc_candidates(local, zone)
    print(local.isoformat(), [choice.isoformat() for choice in choices])
