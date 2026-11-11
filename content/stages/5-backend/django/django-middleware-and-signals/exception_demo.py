"""A view raises; the outer try/except around get_response never fires."""

import logging
from collections.abc import Callable

import django
from django.conf import settings
from django.http import HttpRequest, HttpResponse
from django.test import Client
from django.urls import path

Handler = Callable[[HttpRequest], HttpResponse]


def watcher(get_response: Handler) -> Handler:
    def middleware(request: HttpRequest) -> HttpResponse:
        try:
            response = get_response(request)
        except Exception:
            print("watcher: caught the exception")
            raise
        print("watcher: got a response with status", response.status_code)
        return response

    return middleware


def broken(request: HttpRequest) -> HttpResponse:
    raise RuntimeError("view failed")


urlpatterns = [path("broken/", broken)]


def main() -> None:
    logging.disable(logging.CRITICAL)  # keep Django's error log out of this demo
    settings.configure(
        SECRET_KEY="local-lesson-only",
        ROOT_URLCONF=__name__,
        ALLOWED_HOSTS=["testserver"],
        MIDDLEWARE=[f"{__name__}.watcher"],
    )
    django.setup()
    client = Client(raise_request_exception=False)
    print("client got", client.get("/broken/").status_code)


if __name__ == "__main__":
    main()
