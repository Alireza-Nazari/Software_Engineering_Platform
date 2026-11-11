from catalog import create_tables
from django.urls import Resolver404, resolve
from rest_framework.test import APIClient

create_tables()

try:
    resolve("/api/books/7/publsh/")
except Resolver404:
    print("resolve failed: no pattern matches the misspelled path")

match = resolve("/api/books/999/")
print("resolve ok", match.view_name, match.kwargs)
print("request", APIClient().get("/api/books/999/").status_code)
