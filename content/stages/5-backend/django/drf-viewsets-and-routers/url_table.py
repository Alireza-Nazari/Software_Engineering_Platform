from __future__ import annotations

from lab_setup import setup

setup(__name__)

from django.db import models
from rest_framework import serializers, viewsets
from rest_framework.decorators import action
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.routers import SimpleRouter


class Book(models.Model):
    title: models.CharField[str, str] = models.CharField(max_length=80)

    class Meta:
        app_label = "routing_lab"


class BookSerializer(serializers.ModelSerializer[Book]):
    class Meta:
        model = Book
        fields = ["id", "title"]


class BookViewSet(viewsets.ModelViewSet[Book]):
    queryset = Book.objects.all()
    serializer_class = BookSerializer

    @action(detail=True, methods=["post"], url_path="publish", url_name="publish")
    def publish(self, request: Request, pk: str | None = None) -> Response:
        return Response({})

    @action(detail=False, methods=["get"])
    def published(self, request: Request) -> Response:
        return Response([])


router = SimpleRouter()
router.register("books", BookViewSet, basename="book")
urlpatterns = router.urls

if __name__ == "__main__":
    for entry in router.urls:
        print(entry.pattern, entry.name)
