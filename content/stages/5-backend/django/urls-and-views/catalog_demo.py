import django
from catalog_views import health
from django.conf import settings
from django.core.management import call_command
from django.test import Client
from django.urls import include, path, resolve, reverse

settings.configure(
    ROOT_URLCONF=__name__,
    SECRET_KEY="local-lesson-only",
    ALLOWED_HOSTS=["testserver"],
    DEBUG=False,
)
django.setup()

urlpatterns = [
    path("health/", health, name="health"),
    path("books/", include("catalog_urls")),
]

if __name__ == "__main__":
    call_command("check")
    client = Client()
    url = reverse("catalog:detail", kwargs={"book_id": 7})
    assert resolve(url).view_name == "catalog:detail"
    assert client.get(url).json() == {"id": 7, "title": "River Maps"}
    assert client.get("/books/99/").status_code == 404
    assert client.get("/books/seven/").status_code == 404
    assert client.get("/books/7").status_code == 404
    assert client.post(url).status_code == 405
    assert client.head(url).content == b""
    assert client.options(url)["Allow"] == "GET, HEAD, OPTIONS"
    assert client.get(reverse("health")).content == b"ready"
    print("catalog: 9 checks passed")
    print(url, client.get(url).json())
