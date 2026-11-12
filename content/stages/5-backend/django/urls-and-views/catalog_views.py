from types import MappingProxyType

from django.http import Http404, HttpRequest, HttpResponse, JsonResponse
from django.views import View
from django.views.decorators.http import require_safe

BOOKS = MappingProxyType({7: "River Maps", 8: "Quiet Machines"})


@require_safe
def health(request: HttpRequest) -> HttpResponse:
    return HttpResponse("ready", content_type="text/plain")


class BookDetailView(View):
    def get(self, request: HttpRequest, book_id: int) -> JsonResponse:
        title = BOOKS.get(book_id)
        if title is None:
            raise Http404("Book not found")
        return JsonResponse({"id": book_id, "title": title})
