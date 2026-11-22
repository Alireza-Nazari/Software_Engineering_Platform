import lab
from django.db import connection
from django.db.migrations.exceptions import IrreversibleError
from django.db.migrations.executor import MigrationExecutor


def columns() -> list[str]:
    with connection.cursor() as cursor:
        return [column.name for column in connection.introspection.get_table_description(cursor, "catalog_book")]


executor = MigrationExecutor(connection)
executor.migrate([("catalog", "0001_initial")])
old_apps = executor.loader.project_state([("catalog", "0001_initial")]).apps
OldAuthor = old_apps.get_model("catalog", "Author")
OldBook = old_apps.get_model("catalog", "Book")
author = OldAuthor.objects.create(name="Ada")
OldBook.objects.create(title="Python Patterns", isbn="PY-1", author=author, stock=2)
print("0001 has featured:", "featured" in columns())

executor = MigrationExecutor(connection)
executor.migrate([("catalog", "0002_book_featured")])
from catalog.models import Book

print("0002 has featured:", "featured" in columns())
print("after schema change:", Book.objects.get(isbn="PY-1").featured)
executor = MigrationExecutor(connection)
executor.migrate([("catalog", "0003_feature_python")])
print("after data change:", Book.objects.get(isbn="PY-1").featured)
print("rows preserved:", Book.objects.count())
book = Book.objects.get(isbn="PY-1")
print("old values preserved:", book.title, book.stock)
new_book = Book.objects.create(
    title="Python Next Steps", isbn="PY-2", author_id=book.author_id, stock=1
)
print("later insert featured:", new_book.featured)
executor = MigrationExecutor(connection)
try:
    executor.migrate([("catalog", "0002_book_featured")])
except IrreversibleError:
    print("reverse blocked: IrreversibleError")
else:
    raise AssertionError("The data migration unexpectedly allowed reversal")
