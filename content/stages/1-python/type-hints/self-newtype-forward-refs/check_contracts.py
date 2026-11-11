from typing import TYPE_CHECKING, assert_type

from fluent import WarningLabel
from identifiers import BookId, MemberId, checkout
from traced import shelf_label

if TYPE_CHECKING:
    assert_type(WarningLabel.blank().rename("steps"), WarningLabel)
    assert_type(shelf_label(4, prefix="B"), str)
    assert_type(MemberId(7) + 1, int)
    checkout(MemberId(7), BookId(8))
