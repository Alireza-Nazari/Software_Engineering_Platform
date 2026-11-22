from lab import seed
from catalog.models import Author, Book
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.db.models.deletion import ProtectedError

seed()
chosen = Book.objects.filter(Q(title__startswith="Python") | Q(author__name="Grace"))
print("chosen:", list(chosen.order_by("title").values_list("title", flat=True)))
try:
    Book.objects.get(isbn="MISSING")
except Book.DoesNotExist:
    print("missing book")
try:
    Book.objects.get(author__name="Ada")
except Book.MultipleObjectsReturned:
    print("more than one book")

book = Book.objects.get(isbn="PY-1")
book.title = "x" * 121
try:
    book.full_clean()
except ValidationError:
    print("title validation failed")
try:
    with transaction.atomic():
        Book.objects.filter(isbn="PY-1").update(stock=-1)
except IntegrityError:
    print("stock constraint rejected update")
try:
    Author.objects.get(name="Ada").delete()
except ProtectedError:
    print("author still has books")
