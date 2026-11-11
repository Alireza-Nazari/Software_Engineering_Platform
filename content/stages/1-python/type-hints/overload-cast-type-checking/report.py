from __future__ import annotations

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from record import Record


def render(record: Record) -> str:
    return f"Record: {record.name}"
