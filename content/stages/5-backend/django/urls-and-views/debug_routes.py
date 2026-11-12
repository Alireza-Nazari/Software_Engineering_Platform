from django.conf import settings
from django.http import HttpRequest, HttpResponse
from django.urls import path, resolve

settings.configure()


def detail(request: HttpRequest, slug: str) -> HttpResponse:
    return HttpResponse(slug, content_type="text/plain")


def new_book(request: HttpRequest) -> HttpResponse:
    return HttpResponse("New book page", content_type="text/plain")


# Lesson-only shortcut: resolve(urlconf=...) accepts a ready-made sequence of
# path() objects, so no extra module is needed. It must be a tuple: Django
# caches resolvers by urlconf, and a list raises "unhashable type: 'list'".
broken = (
    path("books/<slug:slug>/", detail, name="detail"),
    path("books/new/", new_book, name="new"),
)
match = resolve("/books/new/", urlconf=broken)
print("before:", match.url_name, match.kwargs)

fixed = (broken[1], broken[0])
match = resolve("/books/new/", urlconf=fixed)
print("after:", match.url_name, match.kwargs)
assert match.func is new_book
assert resolve("/books/river/", urlconf=fixed).func is detail
