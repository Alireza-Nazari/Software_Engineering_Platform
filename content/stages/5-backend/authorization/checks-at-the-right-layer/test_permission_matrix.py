import pytest

from layer_bypass import Document, edit_document, job, web


@pytest.mark.parametrize("entry", [edit_document, web, job])
@pytest.mark.parametrize(
    ("actor", "allowed"),
    [("alice", True), ("bob", False), ("", False)],
)
def test_matrix(entry, actor: str, allowed: bool) -> None:
    doc = Document("alice")
    if allowed:
        entry(actor, doc, "new")
        assert doc.body == "new"
    else:
        with pytest.raises(PermissionError):
            entry(actor, doc, "new")
        assert doc.body == "draft"  # denied means unchanged
