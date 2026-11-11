"""Run with Python 3.13 and Django 5.2; no server or database needed."""

from collections.abc import Callable

import django
from django.conf import settings
from django.http import HttpRequest, HttpResponse
from django.test import Client
from django.urls import path

Handler = Callable[[HttpRequest], HttpResponse]


def trace(get_response: Handler) -> Handler:
    def middleware(request: HttpRequest) -> HttpResponse:
        print("outer: before")
        response = get_response(request)
        print("outer: after")
        return response

    return middleware


def maintenance(get_response: Handler) -> Handler:
    def middleware(request: HttpRequest) -> HttpResponse:
        if request.path == "/closed/":
            print("gate: stop")
            return HttpResponse("Maintenance", status=503)
        return get_response(request)

    return middleware


def stamp(get_response: Handler) -> Handler:
    def middleware(request: HttpRequest) -> HttpResponse:
        print("stamp: before")
        response = get_response(request)
        response["X-Lesson"] = "middleware"
        print("stamp: after")
        return response

    return middleware


def page(request: HttpRequest) -> HttpResponse:
    print("view")
    return HttpResponse("Hello")


urlpatterns = [path("open/", page), path("closed/", page)]


def main() -> None:
    settings.configure(
        SECRET_KEY="local-lesson-only",
        ROOT_URLCONF=__name__,
        ALLOWED_HOSTS=["testserver"],
        MIDDLEWARE=[f"{__name__}.{name}" for name in ("trace", "maintenance", "stamp")],
    )
    django.setup()
    client = Client()
    for url in ("/open/", "/closed/"):
        print(url)
        response = client.get(url)
        print(response.status_code, response.get("X-Lesson", "missing"))


if __name__ == "__main__":
    main()
