"""Integration checks for the practice admin. Run beside manage.py: python admin_checks.py"""
import logging
import os
import sys
import types

import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()
logging.getLogger("django.request").setLevel(logging.CRITICAL)  # keep expected 403s quiet

from django.contrib import admin
from django.contrib.auth.models import Permission, User
from django.core.exceptions import FieldError
from django.forms import modelform_factory
from django.test import Client, RequestFactory, override_settings
from django.test.runner import DiscoverRunner
from django.test.utils import setup_test_environment
from django.urls import path, reverse

from catalog.models import Product
from catalog.owned_admin import OwnedProductAdmin

LIST_URL = reverse("admin:catalog_product_changelist")


def make_staff(name: str, *codenames: str) -> User:
    user = User.objects.create_user(name, password="pw-for-tests", is_staff=True)
    for codename in codenames:
        user.user_permissions.add(Permission.objects.get(codename=codename))
    return user


def login(user: User) -> Client:
    client = Client()
    client.force_login(user)
    return client


def check_registration_and_configuration() -> None:
    assert admin.site.is_registered(Product)
    model_admin = admin.site._registry[Product]
    assert model_admin.list_display == ("name", "sku", "active")
    assert model_admin.readonly_fields == ("sku", "created_at")


def check_search_and_filter() -> None:
    Product.objects.create(name="Desk lamp", sku="LAMP-1")
    Product.objects.create(name="Floor lamp", sku="LAMP-2")
    Product.objects.create(name="Old chair", active=False)
    client = login(make_staff("viewer1", "view_product"))
    found = client.get(LIST_URL, {"q": "Desk"}).context["cl"].result_list
    assert [p.name for p in found] == ["Desk lamp"]
    active = client.get(LIST_URL, {"active__exact": "1"}).context["cl"].result_list
    assert sorted(p.name for p in active) == ["Desk lamp", "Floor lamp"]


def check_selected_action() -> None:
    desk = Product.objects.get(name="Desk lamp")
    floor = Product.objects.get(name="Floor lamp")
    client = login(make_staff("editor1", "view_product", "change_product"))
    response = client.post(
        LIST_URL, {"action": "retire_selected", "_selected_action": [desk.pk]}
    )
    assert response.status_code == 302
    desk.refresh_from_db()
    floor.refresh_from_db()
    assert desk.active is False
    assert floor.active is True


def check_admission_and_permissions() -> None:
    nobody = login(make_staff("nobody"))
    assert nobody.get(LIST_URL).status_code == 403
    viewer = login(make_staff("viewer2", "view_product"))
    assert viewer.get(LIST_URL).status_code == 200
    plain = User.objects.create_user("customer", password="pw-for-tests")
    assert login(plain).get(LIST_URL).status_code == 302  # sent to the login page


def check_form_validation() -> None:
    product = Product.objects.get(name="Floor lamp")
    url = reverse("admin:catalog_product_change", args=[product.pk])
    client = login(make_staff("editor2", "view_product", "change_product"))
    bad = client.post(url, {"name": "", "active": "on"})
    assert bad.status_code == 200 and bad.context["adminform"].form.errors
    product.refresh_from_db()
    assert product.name == "Floor lamp"
    ok = client.post(url, {"name": "Floor lamp XL", "active": "on"})
    assert ok.status_code == 302
    product.refresh_from_db()
    assert product.name == "Floor lamp XL"


def check_readonly_fields() -> None:
    # sku is editable on the model, so only readonly_fields protects it.
    assert Product._meta.get_field("sku").editable is True
    plain = modelform_factory(Product, fields=("name", "sku"))
    form = plain({"name": "x", "sku": "FORGED"})
    assert form.is_valid() and form.cleaned_data["sku"] == "FORGED"
    # created_at is non-editable already; readonly_fields is what lets it be shown.
    assert Product._meta.get_field("created_at").editable is False
    try:
        modelform_factory(Product, fields=("name", "created_at"))
    except FieldError as error:
        assert "non-editable" in str(error)
    else:
        raise AssertionError("expected FieldError")
    # Through the admin, forged sku and created_at values are ignored.
    product = Product.objects.get(name="Floor lamp XL")
    url = reverse("admin:catalog_product_change", args=[product.pk])
    client = login(make_staff("editor3", "view_product", "change_product"))
    stamp = product.created_at
    forged = {
        "name": "Floor lamp XXL",
        "active": "on",
        "sku": "FORGED",
        "created_at": "2000-01-01 00:00:00",
    }
    assert client.post(url, forged).status_code == 302
    product.refresh_from_db()
    assert product.name == "Floor lamp XXL"
    assert product.sku == "LAMP-2"
    assert product.created_at == stamp


def check_direct_post_denied() -> None:
    product = Product.objects.get(name="Old chair")
    url = reverse("admin:catalog_product_change", args=[product.pk])
    viewer = login(make_staff("viewer3", "view_product"))
    assert viewer.get(url).status_code == 200
    assert viewer.post(url, {"name": "Hacked", "active": "on"}).status_code == 403
    product.refresh_from_db()
    assert product.name == "Old chair" and product.active is False
    before = Product.objects.filter(active=False).count()
    # An action POST is not answered with 403: the action is simply not offered.
    response = viewer.post(
        LIST_URL, {"action": "retire_selected", "_selected_action": [product.pk]}
    )
    assert response.status_code == 200
    assert response.context["action_form"] is None  # no action dropdown at all
    assert Product.objects.filter(active=False).count() == before


def check_row_level_access() -> None:
    alice = make_staff("alice", "view_product", "change_product")
    bob = make_staff("bob", "view_product", "change_product")
    mine = Product.objects.create(name="Alice's mug", owner=alice)
    theirs = Product.objects.create(name="Bob's mug", owner=bob)
    request = RequestFactory().get("/")
    request.user = alice
    owned = OwnedProductAdmin(Product, admin.site)
    assert list(owned.get_queryset(request)) == [mine]
    assert owned.has_change_permission(request, mine)
    assert not owned.has_change_permission(request, theirs)
    # The default admin has no such rule: a filter is not authorization.
    everything = admin.site._registry[Product].get_queryset(request)
    assert theirs in everything
    # Over HTTP, a row outside get_queryset() is treated as not found.
    owned_site = admin.AdminSite(name="owned")
    owned_site.register(Product, OwnedProductAdmin)
    urls = types.ModuleType("owned_urls")
    urls.urlpatterns = [path("owned/", owned_site.urls)]  # type: ignore[attr-defined]
    sys.modules["owned_urls"] = urls
    with override_settings(ROOT_URLCONF="owned_urls"):
        client = login(alice)
        base = "/owned/catalog/product/"
        assert client.get(f"{base}{mine.pk}/change/").status_code == 200
        assert client.get(f"{base}{theirs.pk}/change/").status_code == 302
        forged = client.post(f"{base}{theirs.pk}/change/", {"name": "X", "active": "on"})
        assert forged.status_code == 302
    theirs.refresh_from_db()
    assert theirs.name == "Bob's mug"


CHECKS = [
    check_registration_and_configuration,
    check_search_and_filter,
    check_selected_action,
    check_admission_and_permissions,
    check_form_validation,
    check_readonly_fields,
    check_direct_post_denied,
    check_row_level_access,
]


def main() -> None:
    setup_test_environment()  # allows the 'testserver' host and records template contexts
    runner = DiscoverRunner(verbosity=0, interactive=False)
    old_config = runner.setup_databases()
    try:
        for check in CHECKS:
            check()
            print("PASS", check.__name__.removeprefix("check_"))
    finally:
        runner.teardown_databases(old_config)
    print(f"{len(CHECKS)} admin checks passed.")


if __name__ == "__main__":
    main()
