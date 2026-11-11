"""Class-based middleware that keeps request data local. Django 5.2, no server."""

import time
from collections.abc import Callable

import django
from django.conf import settings
from django.http import HttpRequest, HttpResponse
from django.test import Client
from django.urls import path

Handler = Callable[[HttpRequest], HttpResponse]


class TimingMiddleware:
    def __init__(self, get_response: Handler) -> None:
        # Runs once, when Django builds the chain. Keep configuration here.
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponse:
        # Runs for every request. Keep this request's values in locals.
        started = time.perf_counter()
        response = self.get_response(request)
        elapsed_ms = (time.perf_counter() - started) * 1000
        response["X-Elapsed-Ms"] = f"{elapsed_ms:.1f}"
        return response


def page(request: HttpRequest) -> HttpResponse:
    return HttpResponse("Hello")


urlpatterns = [path("open/", page)]


def main() -> None:
    settings.configure(
        SECRET_KEY="local-lesson-only",
        ROOT_URLCONF=__name__,
        ALLOWED_HOSTS=["testserver"],
        MIDDLEWARE=[f"{__name__}.TimingMiddleware"],
    )
    django.setup()
    response = Client().get("/open/")
    print(response.status_code, "X-Elapsed-Ms" in response)


if __name__ == "__main__":
    main()
