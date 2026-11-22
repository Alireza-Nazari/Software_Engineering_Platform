from lab import seed
from catalog.models import Book

seed()
query = Book.objects.filter(isbn="PY-1").values_list("title", flat=True)
sql, parameters = query.query.sql_with_params()
print(sql)
print(parameters)
print(query.explain())
