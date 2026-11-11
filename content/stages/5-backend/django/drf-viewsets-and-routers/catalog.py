from __future__ import annotations

from lab_setup import setup

setup(__name__)

from django.db import connection, models
from django.urls import include, path, reverse
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.routers import SimpleRouter
from rest_framework.test import APIClient


class Book(models.Model):
    title: models.CharField[str, str] = models.CharField(max_length=80)
    published: models.BooleanField[bool, bool] = models.BooleanField(default=False)
    objects: models.Manager[Book] = models.Manager()

    class Meta:
        app_label = "routing_lab"


class BookSerializer(serializers.ModelSerializer[Book]):
    class Meta:
        model = Book
        fields = ["id", "title", "published"]
        read_only_fields = ["id", "published"]


class BookSummarySerializer(serializers.ModelSerializer[Book]):
    class Meta:
        model = Book
        fields = ["id", "title"]


class BookViewSet(viewsets.ModelViewSet[Book]):
    queryset = Book.objects.order_by("id")
    serializer_class = BookSerializer

    def get_serializer_class(self) -> type[serializers.BaseSerializer[Book]]:
        if self.action == "list":
            return BookSummarySerializer
        return BookSerializer

    @action(detail=True, methods=["post"], url_path="publish", url_name="publish")
    def publish(self, request: Request, pk: str | None = None) -> Response:
        book = self.get_object()
        book.published = True
        book.save(update_fields=["published"])
        return Response(self.get_serializer(book).data)

    @action(detail=False, methods=["get"])
    def published(self, request: Request) -> Response:
        books = self.get_queryset().filter(published=True)
        return Response(self.get_serializer(books, many=True).data)


class PublicBookViewSet(viewsets.ReadOnlyModelViewSet[Book]):
    serializer_class = BookSerializer

    def get_queryset(self) -> models.QuerySet[Book]:
        return Book.objects.filter(published=True).order_by("id")


router = SimpleRouter()
router.register("books", BookViewSet, basename="book")
router.register("public-books", PublicBookViewSet, basename="public-book")
urlpatterns = [path("api/", include((router.urls, "catalog"), namespace="catalog"))]


def create_tables() -> None:
    # A throwaway table replaces project migrations only in this isolated lab.
    with connection.schema_editor() as editor:
        editor.create_model(Book)


def demonstrate() -> None:
    create_tables()
    client = APIClient()
    collection = reverse("catalog:book-list")
    public = reverse("catalog:public-book-list")
    created = client.post(collection, {"title": "River Atlas"}, format="json")
    book_id = created.json()["id"]
    detail = reverse("catalog:book-detail", kwargs={"pk": book_id})
    publish = reverse("catalog:book-publish", kwargs={"pk": book_id})
    print("create", created.status_code, created.json())
    print("public before", client.get(public).json())
    print("list", client.get(collection).json())
    print("retrieve", client.get(reverse("catalog:book-detail", kwargs={"pk": book_id})).json())
    changed = client.patch(detail, {"title": "River Atlas, revised"}, format="json")
    print("patch", changed.status_code, changed.json()["title"])
    invalid = client.post(collection, {"title": ""}, format="json")
    print("invalid", invalid.status_code, sorted(invalid.json()))
    print("publish GET", client.get(publish).status_code)
    published = client.post(publish, {}, format="json")
    print("publish POST", published.status_code, published.json()["published"])
    print("published count", len(client.get(reverse("catalog:book-published")).json()))
    print("public after", client.get(public).json())
    print("public POST", client.post(public, {"title": "Other"}, format="json").status_code)
    print("missing", client.get("/api/books/999/").status_code)
    print("delete", client.delete(detail).status_code)
    print("after delete", client.get(detail).status_code)


if __name__ == "__main__":
    demonstrate()
