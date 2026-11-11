"""Deliberate static errors: check this file with mypy; do not copy into an app."""

from typing import TYPE_CHECKING

from identifiers import BookId, MemberId, checkout
from traced import shelf_label

if TYPE_CHECKING:
    checkout(BookId(62), MemberId(1007))
    shelf_label("four")
    shelf_label(4, "B")
