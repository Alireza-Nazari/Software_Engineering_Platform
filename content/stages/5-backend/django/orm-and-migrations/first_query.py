from lab import seed
from catalog.models import Book

seed()
titles = Book.objects.filter(stock__gt=0).order_by("title").values_list("title", flat=True)
print(list(titles))
