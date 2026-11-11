from lab_setup import setup

setup(__name__)

from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.test import APIRequestFactory
from rest_framework.viewsets import ViewSet


class BookViewSet(ViewSet):
    def list(self, request: Request) -> Response:
        return Response({"action": self.action, "titles": ["River Atlas"]})


if __name__ == "__main__":
    view = BookViewSet.as_view({"get": "list"})
    factory = APIRequestFactory()
    response = view(factory.get("/books/"))
    print(response.status_code, response.data)
    print("POST", view(factory.post("/books/", {}, format="json")).status_code)
