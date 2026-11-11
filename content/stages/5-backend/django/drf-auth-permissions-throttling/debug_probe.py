import lab
from django.db.models import QuerySet
from django.shortcuts import get_object_or_404
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.test import APIRequestFactory
from rest_framework.views import APIView


class LeakyList(lab.NoteViewSet):
    def get_queryset(self) -> QuerySet[lab.Note]:
        return lab.Note.objects.all().order_by("id")  # BUG: includes other owners.


class UncheckedDetail(APIView):
    permission_classes = [IsAuthenticated, lab.IsOwner]

    def get(self, request: Request, pk: int) -> Response:
        note = get_object_or_404(lab.Note, pk=pk)
        return Response({"id": note.pk})  # BUG: never calls the object check.


class CheckedDetail(UncheckedDetail):
    def get(self, request: Request, pk: int) -> Response:
        note = get_object_or_404(lab.Note, pk=pk)
        self.check_object_permissions(request, note)
        return Response({"id": note.pk})


factory = APIRequestFactory()
for label, list_view in [("leaky list", LeakyList), ("scoped list", lab.NoteViewSet)]:
    request = factory.get("/notes/", HTTP_AUTHORIZATION=f"Token {lab.ALICE_TOKEN}")
    response = list_view.as_view({"get": "list"})(request)
    print(label + ":", [row["id"] for row in response.data])
for label, detail_view in [("unchecked detail", UncheckedDetail), ("checked detail", CheckedDetail)]:
    request = factory.get("/notes/2/", HTTP_AUTHORIZATION=f"Token {lab.ALICE_TOKEN}")
    response = detail_view.as_view()(request, pk=2)
    print(label + ":", response.status_code)
