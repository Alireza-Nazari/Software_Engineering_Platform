from lab import seed
from catalog.models import Author, Book

seed()
author = Author.objects.get(name="Grace")
book = Book(title="Tiny Guide", isbn="TINY-1", author=author, stock=1)
print("before save:", book.pk)
book.save()
print("created:", Book.objects.get(isbn="TINY-1").title)
book.title = "Tiny Guide, revised"
print("before second save:", Book.objects.get(pk=book.pk).title)
book.save(update_fields=["title"])
book.refresh_from_db()
print("saved:", book.title)
book.delete()
print("remaining:", Book.objects.filter(isbn="TINY-1").count())
