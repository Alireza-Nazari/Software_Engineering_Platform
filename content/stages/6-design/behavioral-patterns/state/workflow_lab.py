from workflow import Document


def check_contract() -> None:
    for text in ("", " \t\n", "\u2003"):
        blank = Document(text)
        before = (blank.status, blank.text, blank.render())
        try:
            blank.apply("submit")
        except ValueError as error:
            assert str(error) == "cannot submit blank text"
        else:
            raise AssertionError("blank submission succeeded")
        assert (blank.status, blank.text, blank.render()) == before

    padded = Document("\tNotes\n")
    padded.apply("submit")
    assert padded.status == "review"
    assert padded.text == "\tNotes\n"

    first = Document("First")
    second = Document("Second")
    alias = first
    assert first.render() == "[draft] First"
    first.apply("submit")
    assert first.status == "review"
    assert first.render() == "[review] First"
    first.apply("reject")
    assert first.status == "draft"
    assert first.render() == "[draft] First"
    first.apply("submit")
    first.apply("approve")
    assert first.status == "published"
    assert first.text == "First"
    assert first.render() == "First"
    assert first is alias
    assert second.status == "draft"
    assert second.text == "Second"
    assert second.render() == "[draft] Second"

    for attribute in ("text", "status"):
        try:
            setattr(first, attribute, "replacement")
        except AttributeError:
            pass
        else:
            raise AssertionError("read-only property accepted assignment")
    assert (first.status, first.text) == ("published", "First")

    rejected_cases = (
        ((), ("approve", "reject", "unknown")),
        (("submit",), ("submit", "unknown")),
        (("submit", "approve"), ("submit", "approve", "reject", "unknown")),
    )
    for setup_events, rejected_events in rejected_cases:
        doc = Document("Keep this text")
        for event in setup_events:
            doc.apply(event)
        for event in rejected_events:
            before = (doc.status, doc.text, doc.render())
            try:
                doc.apply(event)
            except ValueError as error:
                assert str(error) == f"{event} not allowed in {before[0]}"
            else:
                raise AssertionError("forbidden event succeeded")
            assert (doc.status, doc.text, doc.render()) == before
    print("contract checks passed: guards, transitions, rendering, rejection, ownership")


def process_requests() -> None:
    doc = Document("Release notes")
    for event in ("approve", "submit", "approve", "approve"):
        before = doc.status
        try:
            doc.apply(event)
        except ValueError as error:
            print(f"rejected: {before} + {event}: {error}")
        else:
            print(f"accepted: {before} + {event} -> {doc.status}")


if __name__ == "__main__":
    check_contract()
    process_requests()
