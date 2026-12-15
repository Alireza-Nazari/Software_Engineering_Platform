import os

import django

os.environ["DJANGO_SETTINGS_MODULE"] = "lab_settings"
django.setup()

from django.db import connection  # noqa: E402

from library.models import Author as Author, Book as Book  # noqa: E402

_schema_ready = False


def reset_data() -> None:
    """Recreate the fixture in this process's disposable in-memory database."""
    global _schema_ready
    if not _schema_ready:
        with connection.schema_editor() as editor:
            editor.create_model(Author)
            editor.create_model(Book)
        _schema_ready = True
    Book.objects.all().delete()
    Author.objects.all().delete()
    ada = Author.objects.create(id=1, name="Ada")
    ben = Author.objects.create(id=2, name="Ben")
    Author.objects.create(id=3, name="Cy")
    Book.objects.bulk_create([
        Book(id=1, title="Orbits", author=ada, published=True, stock=2),
        Book(id=2, title="Tides", author=ada, published=True, stock=0),
        Book(id=3, title="Draft", author=ben, published=False, stock=5),
        Book(id=4, title="Maps", author=ben, published=True, stock=4),
    ])
