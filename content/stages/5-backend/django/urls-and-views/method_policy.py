import django
from django.conf import settings
from django.http import HttpRequest, HttpResponse, HttpResponseNotAllowed
from django.test import Client
from django.urls import NoReverseMatch, path, reverse
from django.views import View
from django.views.decorators.http import require_safe

settings.configure(
    ROOT_URLCONF=__name__,
    SECRET_KEY="local-lesson-only",
    ALLOWED_HOSTS=["testserver"],
)
django.setup()


def manual_greeting(request: HttpRequest) -> HttpResponse:
    if request.method not in ("GET", "HEAD"):
        return HttpResponseNotAllowed(["GET", "HEAD"])
    return HttpResponse("Hello", content_type="text/plain")


@require_safe
def decorated_greeting(request: HttpRequest) -> HttpResponse:
    return HttpResponse("Hello", content_type="text/plain")


class ClassGreeting(View):
    def get(self, request: HttpRequest) -> HttpResponse:
        return HttpResponse("Hello", content_type="text/plain")


def detail(request: HttpRequest, book_id: int) -> HttpResponse:
    return HttpResponse(str(book_id))


urlpatterns = [
    path("manual/", manual_greeting),
    path("decorated/", decorated_greeting),
    path("class/", ClassGreeting.as_view()),
    path("books/<int:book_id>/", detail, name="detail"),
]

client = Client()
for url in ("/manual/", "/decorated/", "/class/"):
    response = client.post(url)
    print(url, response.status_code, "Allow:", response["Allow"])

for kwargs in ({"book_id": 7}, {"id": 7}, {"book_id": "seven"}):
    try:
        print(kwargs, "->", reverse("detail", kwargs=kwargs))
    except NoReverseMatch as error:
        print(kwargs, "-> NoReverseMatch:", str(error).splitlines()[0][:100])
