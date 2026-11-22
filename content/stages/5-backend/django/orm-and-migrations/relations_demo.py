from lab import seed
from catalog.models import Author, Book
from django.db import connection
from django.db.models import Count
from django.test.utils import CaptureQueriesContext

seed()
with CaptureQueriesContext(connection) as slow:
    labels = [f"{book.title}: {book.author.name}" for book in Book.objects.order_by("title")]
print(labels)
print("queries without join:", len(slow))

with CaptureQueriesContext(connection) as fast:
    labels = [
        f"{book.title}: {book.author.name}"
        for book in Book.objects.select_related("author").order_by("title")
    ]
print("queries with join:", len(fast))

with CaptureQueriesContext(connection) as prefetched:
    shelves = [
        (author.name, sorted(book.title for book in author.books.all()))
        for author in Author.objects.prefetch_related("books").order_by("name")
    ]
print(shelves)
print("queries with prefetch:", len(prefetched))
print(list(Author.objects.annotate(book_count=Count("books")).order_by("name").values_list("name", "book_count")))
