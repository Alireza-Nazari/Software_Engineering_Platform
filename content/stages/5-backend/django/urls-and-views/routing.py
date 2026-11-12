import django
from django.conf import settings
from django.http import HttpRequest, HttpResponse
from django.test import Client
from django.urls import include, path, resolve, reverse

settings.configure(
    ROOT_URLCONF=__name__,
    SECRET_KEY="local-lesson-only",
    ALLOWED_HOSTS=["testserver"],
)
django.setup()


def detail(request: HttpRequest, book_id: int) -> HttpResponse:
    edition = request.GET.get("edition", "paper")
    return HttpResponse(f"Book {book_id}: {edition}", content_type="text/plain")


book_patterns = [path("<int:book_id>/", detail, name="detail")]
urlpatterns = [path("books/", include((book_patterns, "catalog")))]

url = reverse("catalog:detail", kwargs={"book_id": 7})
match = resolve(url)
print(url)
print(match.view_name, match.kwargs)
response = Client().get(url, {"edition": "ebook"})
print(response.status_code, response.content.decode())
print(Client().get("/books/seven/").status_code)
