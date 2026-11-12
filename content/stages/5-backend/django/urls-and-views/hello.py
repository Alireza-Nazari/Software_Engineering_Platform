from django.conf import settings
from django.http import HttpRequest, HttpResponse
from django.test import RequestFactory

settings.configure(DEFAULT_CHARSET="utf-8")


def hello(request: HttpRequest) -> HttpResponse:
    return HttpResponse("Hello, reader!", content_type="text/plain")


response = hello(RequestFactory().get("/hello/"))
print(response.status_code, response.content.decode())
