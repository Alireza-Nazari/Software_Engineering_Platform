import django
from django.conf import settings
from django.http import HttpRequest, HttpResponse
from django.test import Client
from django.urls import path
from django.views import View
from django.views.decorators.http import require_safe

settings.configure(
    ROOT_URLCONF=__name__,
    SECRET_KEY="local-lesson-only",
    ALLOWED_HOSTS=["testserver"],
)
django.setup()


@require_safe
def function_greeting(request: HttpRequest) -> HttpResponse:
    return HttpResponse("Hello", content_type="text/plain")


class GreetingView(View):
    def get(self, request: HttpRequest) -> HttpResponse:
        return HttpResponse("Hello", content_type="text/plain")


urlpatterns = [
    path("function/", function_greeting),
    path("class/", GreetingView.as_view()),
]

client = Client()
for url in ("/function/", "/class/"):
    response = client.get(url)
    head = client.head(url)
    rejected = client.post(url)
    print(url, response.status_code, response.content.decode())
    print("HEAD", head.status_code, "body bytes", len(head.content))
    print("POST", rejected.status_code, "Allow", rejected["Allow"])
print("class OPTIONS", client.options("/class/").status_code)
