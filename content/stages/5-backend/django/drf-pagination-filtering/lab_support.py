"""An isolated DRF lab: import only in a fresh Python process."""
from __future__ import annotations

from typing import Any

import django
from django.conf import settings

settings.configure(
    SECRET_KEY="local-pagination-lab-only",
    DEBUG=False,
    ALLOWED_HOSTS=["testserver"],
    ROOT_URLCONF=__name__,
    INSTALLED_APPS=[
        "django.contrib.auth", "django.contrib.contenttypes",
        "rest_framework", "django_filters",
    ],
    DATABASES={"default": {
        "ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"
    }},
    MIDDLEWARE=[],
    REST_FRAMEWORK={"DEFAULT_RENDERER_CLASSES": [
        "rest_framework.renderers.JSONRenderer"
    ]},
)
django.setup()

from django.contrib.auth.models import User
from django.db import connection, models
from django.db.models import QuerySet
from django_filters import rest_framework as df
from rest_framework import filters, pagination, serializers, viewsets
from rest_framework.authentication import BasicAuthentication
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.routers import SimpleRouter
from rest_framework.test import APIClient
from rest_framework.throttling import UserRateThrottle


class Ticket(models.Model):
    title = models.CharField(max_length=80)
    status = models.CharField(
        max_length=6, choices=[("open", "Open"), ("closed", "Closed")]
    )
    priority = models.PositiveSmallIntegerField()
    owner_id = models.PositiveIntegerField()

    class Meta:
        app_label = "ticket_lab"


class TicketSerializer(serializers.ModelSerializer):
    class Meta:
        model = Ticket
        fields = ["id", "title", "status", "priority"]


class TicketFilter(df.FilterSet):
    min_priority = df.NumberFilter(
        field_name="priority", lookup_expr="gte", min_value=1, max_value=5
    )

    class Meta:
        model = Ticket
        fields = ["status"]


class StableOrdering(filters.OrderingFilter):
    def get_ordering(self, request: Request, queryset: QuerySet[Ticket],
                     view: TicketViewSet) -> list[str]:
        ordering = list(super().get_ordering(request, queryset, view) or ["id"])
        if not any(field.lstrip("-") == "id" for field in ordering):
            ordering.append("id")
        return ordering


class TicketPages(pagination.PageNumberPagination):
    page_size = 2
    page_size_query_param = "page_size"
    max_page_size = 3


class TicketOffsets(pagination.LimitOffsetPagination):
    default_limit = 2
    max_limit = 3


class TicketCursor(pagination.CursorPagination):
    page_size = 2
    ordering = "-id"


class LabThrottle(UserRateThrottle):
    rate = "1000/min"


class TicketViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = TicketSerializer
    authentication_classes = [BasicAuthentication]
    permission_classes = [IsAuthenticated]
    throttle_classes = [LabThrottle]
    pagination_class = TicketPages
    filter_backends = [df.DjangoFilterBackend, filters.SearchFilter, StableOrdering]
    filterset_class = TicketFilter
    search_fields = ["title"]
    ordering_fields = ["priority", "id"]
    ordering = ["-priority", "id"]

    def get_queryset(self) -> QuerySet[Ticket]:
        return Ticket.objects.filter(owner_id=self.request.user.pk)


class OffsetTicketViewSet(TicketViewSet):
    pagination_class = TicketOffsets


class CursorTicketViewSet(TicketViewSet):
    pagination_class = TicketCursor
    # Cursor position uses an immutable key, not editable priority.
    filter_backends = [df.DjangoFilterBackend, filters.SearchFilter]


router = SimpleRouter()
router.register("tickets", TicketViewSet, basename="ticket")
router.register("offset-tickets", OffsetTicketViewSet, basename="offset-ticket")
router.register("feed", CursorTicketViewSet, basename="feed")
urlpatterns = router.urls

# A real project creates tables with migrations. This disposable lab has one table.
with connection.schema_editor() as editor:
    editor.create_model(Ticket)

Ticket.objects.bulk_create([
    Ticket(id=1, title="Login slow", status="open", priority=2, owner_id=1),
    Ticket(id=2, title="Login broken", status="open", priority=5, owner_id=1),
    Ticket(id=3, title="Login fixed", status="closed", priority=4, owner_id=1),
    Ticket(id=4, title="Login timeout", status="open", priority=5, owner_id=1),
    Ticket(id=5, title="Login help", status="open", priority=3, owner_id=1),
    Ticket(id=6, title="Private login", status="open", priority=5, owner_id=2),
])


def client_for(user_id: int = 1) -> APIClient:
    client = APIClient()
    # Test shortcut: authentication itself was taught in the preceding lesson.
    client.force_authenticate(user=User(pk=user_id, username=f"user{user_id}"))
    return client


def result_ids(data: dict[str, Any]) -> list[int]:
    return [row["id"] for row in data["results"]]
