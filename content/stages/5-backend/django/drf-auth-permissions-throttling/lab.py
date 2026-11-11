"""Disposable, in-process DRF app. Import before importing DRF in each probe."""

from django.conf import settings

settings.configure(
    SECRET_KEY="local-lesson-only-do-not-deploy",
    ROOT_URLCONF=__name__,
    ALLOWED_HOSTS=["testserver"],
    INSTALLED_APPS=[
        "django.contrib.auth", "django.contrib.contenttypes",
        "django.contrib.sessions", "rest_framework", "rest_framework.authtoken",
    ],
    MIDDLEWARE=[
        "django.contrib.sessions.middleware.SessionMiddleware",
        "django.contrib.auth.middleware.AuthenticationMiddleware",
    ],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
    CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}},
    DEFAULT_AUTO_FIELD="django.db.models.AutoField",
    USE_TZ=True,
    REST_FRAMEWORK={
        "DEFAULT_AUTHENTICATION_CLASSES": [
            "rest_framework.authentication.TokenAuthentication",
            "rest_framework.authentication.SessionAuthentication",
        ],
        "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
        "DEFAULT_THROTTLE_CLASSES": ["rest_framework.throttling.ScopedRateThrottle"],
        "DEFAULT_THROTTLE_RATES": {"notes": "60/min", "exports": "2/min"},
        "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    },
)

import django

django.setup()

from django.contrib.auth.models import User
from django.core.management import call_command
from django.db import connection, models
from django.db.models import QuerySet
from django.urls import path
from rest_framework import serializers, viewsets
from rest_framework.authentication import SessionAuthentication
from rest_framework.authtoken.models import Token
from rest_framework.permissions import AllowAny, BasePermission, IsAdminUser, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.routers import SimpleRouter
from rest_framework.test import APIClient
from rest_framework.views import APIView


class Note(models.Model):
    owner = models.ForeignKey(User, on_delete=models.CASCADE)
    title = models.CharField(max_length=80)

    class Meta:
        app_label = "lesson"


class NoteSerializer(serializers.ModelSerializer[Note]):
    class Meta:
        model = Note
        fields = ["id", "owner", "title"]
        read_only_fields = ["id", "owner"]


class IsOwner(BasePermission):
    def has_object_permission(self, request: Request, view: APIView, obj: Note) -> bool:
        return bool(request.user.is_authenticated and obj.owner_id == request.user.pk)


class NoteViewSet(viewsets.ModelViewSet[Note]):
    serializer_class = NoteSerializer
    permission_classes = [IsAuthenticated, IsOwner]
    throttle_scope = "notes"

    def get_queryset(self) -> QuerySet[Note]:
        return Note.objects.filter(owner=self.request.user).order_by("id")

    def perform_create(self, serializer: serializers.BaseSerializer[Note]) -> None:
        serializer.save(owner=self.request.user)


class IdentityView(APIView):
    def get(self, request: Request) -> Response:
        return Response({"user": request.user.get_username()})

    def post(self, request: Request) -> Response:
        return Response({"user": request.user.get_username()})


class StaffView(IdentityView):
    permission_classes = [IsAdminUser]


class SessionView(IdentityView):
    authentication_classes = [SessionAuthentication]


class PublicView(APIView):
    permission_classes = [AllowAny]

    def get(self, request: Request) -> Response:
        return Response({"public": True})


class ExportView(APIView):
    throttle_scope = "exports"

    def get(self, request: Request) -> Response:
        titles = list(Note.objects.filter(owner=request.user).values_list("title", flat=True))
        return Response({"titles": titles})


router = SimpleRouter()
router.register("notes", NoteViewSet, basename="note")
urlpatterns = router.urls + [
    path("identity/", IdentityView.as_view()),
    path("staff/", StaffView.as_view()),
    path("session/", SessionView.as_view()),
    path("public/", PublicView.as_view()),
    path("exports/", ExportView.as_view()),
    path("export-preview/", ExportView.as_view()),
]

# Real apps use manage.py migrate and an installed app with model migrations.
call_command("migrate", verbosity=0)
with connection.schema_editor() as editor:
    editor.create_model(Note)

alice = User.objects.create_user("alice", password="lesson-password")
bob = User.objects.create_user("bob", password="lesson-password")
Note.objects.create(owner=alice, title="Alice draft")
Note.objects.create(owner=bob, title="Bob private")
Note.objects.create(owner=alice, title="Alice checklist")

# Fixed test credentials are only for this disposable database. Never deploy them.
ALICE_TOKEN = Token.objects.create(user=alice, key="a" * 40).key
BOB_TOKEN = Token.objects.create(user=bob, key="b" * 40).key


def token_client(key: str) -> APIClient:
    client = APIClient(enforce_csrf_checks=True)
    client.credentials(HTTP_AUTHORIZATION=f"Token {key}")
    return client
