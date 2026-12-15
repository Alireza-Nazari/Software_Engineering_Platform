"""Simple title editing; no lending policy lives here."""


def rename_title(titles: dict[str, str], book_id: str, title: str) -> str:
    if book_id not in titles:
        raise KeyError(book_id)
    cleaned = title.strip()
    if not cleaned:
        raise ValueError("title is required")
    titles[book_id] = cleaned
    return cleaned
