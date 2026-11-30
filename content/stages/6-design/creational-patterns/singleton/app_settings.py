"""An ordinary settings class and a convenient module-level default."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    timeout: int = 5


DEFAULT = Settings()
