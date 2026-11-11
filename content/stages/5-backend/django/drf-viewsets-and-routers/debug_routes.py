from lab_setup import setup

setup(__name__)

from django.urls import NoReverseMatch, include, path, reverse
from rest_framework.routers import SimpleRouter

from minimal import BookViewSet

try:
    SimpleRouter().register("books", BookViewSet)
except AssertionError:
    print("registration failed: supply basename without a queryset")

router = SimpleRouter()
router.register("books", BookViewSet, basename="book")
urlpatterns = [path("api/", include((router.urls, "catalog"), namespace="catalog"))]

try:
    reverse("catalog:books-list")
except NoReverseMatch:
    print("reverse failed: the name uses book, not books")

print("fixed", reverse("catalog:book-list"))
