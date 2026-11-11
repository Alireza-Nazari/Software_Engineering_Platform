from lab_setup import setup

setup(__name__)

from django.urls import include, path, resolve, reverse
from rest_framework.exceptions import NotFound
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.routers import SimpleRouter
from rest_framework.test import APIClient
from rest_framework.viewsets import ViewSet


class BookViewSet(ViewSet):
    def list(self, request: Request) -> Response:
        return Response([{"id": 7, "title": "River Atlas"}])

    def retrieve(self, request: Request, pk: str | None = None) -> Response:
        if pk != "7":
            raise NotFound("Book not found.")
        return Response({"id": 7, "title": "River Atlas"})


router = SimpleRouter()
router.register("books", BookViewSet, basename="book")
urlpatterns = [path("api/", include((router.urls, "catalog"), namespace="catalog"))]

if __name__ == "__main__":
    url = reverse("catalog:book-detail", kwargs={"pk": 7})
    match = resolve(url)
    client = APIClient()
    response = client.get(url)
    print(url)
    print(match.view_name, match.kwargs)
    print(response.status_code, response.json())
    print("missing book", client.get("/api/books/99/").status_code)
    print("POST collection", client.post("/api/books/", {}, format="json").status_code)
