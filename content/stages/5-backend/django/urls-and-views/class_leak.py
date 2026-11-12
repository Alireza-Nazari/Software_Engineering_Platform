import django
from django.conf import settings
from django.http import HttpRequest, HttpResponse
from django.test import Client
from django.urls import path
from django.views import View

settings.configure(
    ROOT_URLCONF=__name__,
    SECRET_KEY="local-lesson-only",
    ALLOWED_HOSTS=["testserver"],
)
django.setup()


class LeakyView(View):
    seen: list[str] = []  # one list, owned by the class

    def get(self, request: HttpRequest) -> HttpResponse:
        self.seen.append(request.GET["name"])
        return HttpResponse(", ".join(self.seen), content_type="text/plain")


class SafeView(View):
    def get(self, request: HttpRequest) -> HttpResponse:
        seen = [request.GET["name"]]  # a new list for each request
        return HttpResponse(", ".join(seen), content_type="text/plain")


urlpatterns = [
    path("leaky/", LeakyView.as_view()),
    path("safe/", SafeView.as_view()),
]

client = Client()
for url in ("/leaky/", "/safe/"):
    first = client.get(url, {"name": "Mina"})
    second = client.get(url, {"name": "Omar"})
    print(url, "first:", first.content.decode(), "| second:", second.content.decode())
