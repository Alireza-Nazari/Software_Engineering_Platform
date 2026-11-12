"""Integration checks for the practice admin. Run beside manage.py: python admin_checks.py"""
import logging
import os

import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()
logging.getLogger("django.request").setLevel(logging.CRITICAL)  # keep expected 403s quiet

from django.contrib import admin
from django.contrib.auth.models import Permission, User
from django.test import Client
from django.test.runner import DiscoverRunner
from django.test.utils import setup_test_environment
from django.urls import reverse

from catalog.models import Product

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
    assert model_admin.list_display == ("name", "active")
    assert "created_at" in model_admin.readonly_fields


def check_search_and_filter() -> None:
    Product.objects.create(name="Desk lamp")
    Product.objects.create(name="Floor lamp")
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


def check_form_validation_and_readonly() -> None:
    product = Product.objects.get(name="Floor lamp")
    url = reverse("admin:catalog_product_change", args=[product.pk])
    client = login(make_staff("editor2", "view_product", "change_product"))
    bad = client.post(url, {"name": "", "active": "on"})
    assert bad.status_code == 200 and bad.context["adminform"].form.errors
    product.refresh_from_db()
    assert product.name == "Floor lamp"
    stamp = product.created_at
    ok = client.post(
        url,
        {"name": "Floor lamp XL", "active": "on", "created_at": "2000-01-01 00:00:00"},
    )
    assert ok.status_code == 302
    product.refresh_from_db()
    assert product.name == "Floor lamp XL"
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
    viewer.post(
        LIST_URL, {"action": "retire_selected", "_selected_action": [product.pk]}
    )
    assert Product.objects.filter(active=False).count() == before


CHECKS = [
    check_registration_and_configuration,
    check_search_and_filter,
    check_selected_action,
    check_admission_and_permissions,
    check_form_validation_and_readonly,
    check_direct_post_denied,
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
