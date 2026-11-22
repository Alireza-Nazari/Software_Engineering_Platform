from lab import seed
from catalog.models import Book
from django.db import transaction
from django.db.models import F


def reserve_one(isbn: str) -> bool:
    changed = Book.objects.filter(isbn=isbn, stock__gt=0).update(stock=F("stock") - 1)
    return changed == 1


seed()
first = Book.objects.get(isbn="WEB-1")
second = Book.objects.get(isbn="WEB-1")
first.stock -= 1
first.save(update_fields=["stock"])
second.stock -= 1
second.save(update_fields=["stock"])
print("two stale saves:", Book.objects.get(isbn="WEB-1").stock)

Book.objects.filter(isbn="WEB-1").update(stock=1)
print("conditional claims:", reserve_one("WEB-1"), reserve_one("WEB-1"))
print("remaining:", Book.objects.get(isbn="WEB-1").stock)

Book.objects.filter(isbn="WEB-1").update(stock=1)
try:
    with transaction.atomic():
        print("claimed inside transaction:", reserve_one("WEB-1"))
        raise ValueError("Simulated failure while recording the reservation")
except ValueError:
    print("reservation rolled back")
print("after rollback:", Book.objects.get(isbn="WEB-1").stock)
