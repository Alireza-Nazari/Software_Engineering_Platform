from catalog_views import health
from django.urls import include, path

urlpatterns = [
    path("health/", health, name="health"),
    path("books/", include("catalog_urls")),
]
