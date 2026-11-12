from django.test import SimpleTestCase, override_settings
from django.urls import resolve, reverse


class CatalogRoutes(SimpleTestCase):
    def test_detail_returns_json(self) -> None:
        response = self.client.get(reverse("catalog:detail", kwargs={"book_id": 7}))
        self.assertEqual(response.json(), {"id": 7, "title": "River Maps"})

    def test_missing_book_is_404_but_routes(self) -> None:
        self.assertEqual(resolve("/books/99/").view_name, "catalog:detail")
        self.assertEqual(self.client.get("/books/99/").status_code, 404)

    def test_post_is_405(self) -> None:
        self.assertEqual(self.client.post("/books/7/").status_code, 405)

    @override_settings(ROOT_URLCONF="catalog_urls")
    def test_child_urlconf_alone(self) -> None:
        # As the root, the child is the whole site, and no namespace is added.
        self.assertEqual(resolve("/7/").view_name, "detail")
