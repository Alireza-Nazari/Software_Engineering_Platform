from catalog_views import BookDetailView
from django.urls import path

app_name = "catalog"
urlpatterns = [path("<int:book_id>/", BookDetailView.as_view(), name="detail")]
