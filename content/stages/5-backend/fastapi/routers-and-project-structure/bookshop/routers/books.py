from fastapi import APIRouter, HTTPException

from bookshop.catalog import find_title
from bookshop.schemas import BookOut

router = APIRouter(prefix="/books", tags=["books"])


@router.get("/{book_id}", response_model=BookOut)
def read_book(book_id: int) -> BookOut:
    title = find_title(book_id)
    if title is None:
        raise HTTPException(status_code=404, detail="Book not found")
    return BookOut(id=book_id, title=title)
