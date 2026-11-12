from pathlib import Path

from task_api import Store, execute

DOCS = Path(__file__).parent / "documents"


def doc(name: str) -> str:
    return (DOCS / f"{name}.graphql").read_text()


def test_read_card_selects_only_requested_fields() -> None:
    result = execute(doc("read_card"), {"id": "1"})
    assert result.formatted == {"data": {"task": {"id": "1", "title": "Write tests"}}}


def test_variable_defaults_null_and_false() -> None:
    assert [t["id"] for t in execute(doc("task_list")).data["tasks"]] == ["1", "3"]  # type: ignore[index]
    nulled = execute(doc("task_list"), {"state": None})
    assert [t["id"] for t in nulled.data["tasks"]] == ["1", "2"]  # type: ignore[index]


def test_mark_done_changes_the_store() -> None:
    store = Store()
    result = execute(doc("mark_done"), {"id": "1"}, store=store)
    assert result.formatted == {"data": {"setDone": {"id": "1", "done": True}}}
    assert store.tasks["1"].done is True


def test_quoted_int_is_a_request_error() -> None:
    result = execute(doc("task_list"), {"count": "1"})
    assert result.data is None
    assert result.errors and "Int cannot represent non-integer" in result.errors[0].message
    assert result.errors[0].path is None  # a request error has no path


def test_resolver_failure_is_an_execution_error_with_a_path() -> None:
    result = execute(doc("task_list"), {"count": 0})
    assert result.errors and result.errors[0].path == ["tasks"]
    assert result.data is None  # tasks is non-null, so the null climbs to data


def test_unknown_id_is_null_not_an_error() -> None:
    result = execute(doc("mark_done"), {"id": "9"})
    assert result.formatted == {"data": {"setDone": None}}
