import django
from django.conf import settings
from django.http import HttpRequest, HttpResponse
from django.test import Client, RequestFactory
from django.urls import path
from django.views import View

settings.configure(
    ROOT_URLCONF=__name__,
    SECRET_KEY="local-lesson-only",
    ALLOWED_HOSTS=["testserver"],
)
django.setup()


class GreetingView(View):
    def get(self, request: HttpRequest) -> HttpResponse:
        return HttpResponse("Hello", content_type="text/plain")


urlpatterns = [path("greet/", GreetingView.as_view())]

direct = GreetingView.as_view()(RequestFactory().head("/greet/"))
assert isinstance(direct, HttpResponse)
through_client = Client().head("/greet/")
print("RequestFactory HEAD body length:", len(direct.content))
print("Client HEAD body length:", len(through_client.content))
