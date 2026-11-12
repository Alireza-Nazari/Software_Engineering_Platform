from django.conf import settings
from django.http import HttpRequest, HttpResponse
from django.test import override_settings
from django.urls import path, resolve

settings.configure()


def detail(request: HttpRequest, slug: str) -> HttpResponse:
    return HttpResponse(slug, content_type="text/plain")


def new_book(request: HttpRequest) -> HttpResponse:
    return HttpResponse("New book page", content_type="text/plain")


broken = (
    path("books/<slug:slug>/", detail, name="detail"),
    path("books/new/", new_book, name="new"),
)
with override_settings(ROOT_URLCONF=broken):
    match = resolve("/books/new/")
    print("before:", match.url_name, match.kwargs)

fixed = (broken[1], broken[0])
with override_settings(ROOT_URLCONF=fixed):
    match = resolve("/books/new/")
    print("after:", match.url_name, match.kwargs)
    assert match.func is new_book
    assert resolve("/books/river/").func is detail
