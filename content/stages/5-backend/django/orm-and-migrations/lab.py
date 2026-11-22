"""Each demo process gets a fresh, in-memory database."""
import os

import django

os.environ["DJANGO_SETTINGS_MODULE"] = "lab_settings"
os.environ["CATALOG_DB"] = ":memory:"
django.setup()

from django.core.management import call_command
from catalog.models import Author, Book


def seed() -> None:
    """Reset the known sample data in this process's in-memory database."""
    call_command("migrate", verbosity=0)
    Book.objects.all().delete()
    Author.objects.all().delete()
    ada = Author.objects.create(name="Ada")
    grace = Author.objects.create(name="Grace")
    Book.objects.create(title="Python Patterns", isbn="PY-1", author=ada, stock=2)
    Book.objects.create(title="SQL Field Notes", isbn="SQL-1", author=ada, stock=0)
    Book.objects.create(title="Web Systems", isbn="WEB-1", author=grace, stock=1)
