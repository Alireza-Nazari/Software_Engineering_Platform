def find_title(book_id: int) -> str | None:
    titles = {1: "Orbit", 2: "Tides"}
    return titles.get(book_id)
