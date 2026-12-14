"""Parking fees: the calculation is code, the numbers are configuration."""
import math
import tomllib
from dataclasses import dataclass


@dataclass(frozen=True)
class Rates:
    hourly_cents: int = 300
    daily_cap_cents: int = 2000
    grace_minutes: int = 15


KNOWN_KEYS = {"hourly_cents", "daily_cap_cents", "grace_minutes"}


def parse_rates(text: str, env: dict[str, str] | None = None) -> Rates:
    """Defaults, then the TOML text, then PARKING_* environment overrides."""
    values = tomllib.loads(text)
    for name in (env or {}):
        if name.startswith("PARKING_"):
            values[name.removeprefix("PARKING_").lower()] = int(env[name])
    unknown = set(values) - KNOWN_KEYS
    if unknown:
        raise ValueError(f"unknown setting(s): {sorted(unknown)}")
    for key, value in values.items():
        if type(value) is not int or value < 0:
            raise ValueError(f"{key} must be a whole number >= 0, got {value!r}")
    return Rates(**values)


def fee_cents(minutes: int, rates: Rates) -> int:
    if minutes <= rates.grace_minutes:
        return 0
    hours = math.ceil(minutes / 60)
    return min(hours * rates.hourly_cents, rates.daily_cap_cents)
