"""Offline model: a request completes, its reply is lost, and a retry arrives."""

from collections.abc import Callable


def retry_once(operation: Callable[[], str]) -> str:
    try:
        operation()  # The server completes this attempt.
        raise TimeoutError("simulated lost response")
    except TimeoutError:
        return operation()


def main() -> None:
    put_drafts: dict[str, str] = {}
    post_drafts: dict[str, str] = {}

    def put_draft() -> str:
        put_drafts["D7"] = "three notebooks"
        return "D7"

    def post_draft() -> str:
        draft_id = f"D{len(post_drafts) + 1}"
        post_drafts[draft_id] = "three notebooks"
        return draft_id

    print("PUT retry returned:", retry_once(put_draft))
    print("PUT draft count:", len(put_drafts))
    print("POST retry returned:", retry_once(post_draft))
    print("POST draft count:", len(post_drafts))
    assert put_drafts == {"D7": "three notebooks"}
    assert list(post_drafts) == ["D1", "D2"]


if __name__ == "__main__":
    main()
