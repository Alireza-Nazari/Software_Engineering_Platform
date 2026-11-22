from lab import seed
from catalog.models import Book
from django.db import connection
from django.test.utils import CaptureQueriesContext

seed()
with CaptureQueriesContext(connection) as queries:
    books = Book.objects.filter(stock__gt=0).order_by("title")
    print("built:", len(queries))
    print([book.title for book in books])
    print("first read:", len(queries))
    print([book.title for book in books])
    print("second read:", len(queries))
    Book.objects.filter(isbn="PY-1").update(stock=0)
    print("cached:", [book.title for book in books])
    print("fresh:", list(books.all().values_list("title", flat=True)))
