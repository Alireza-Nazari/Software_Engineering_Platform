"""Run with Python and Django installed: python verify_auth.py."""

import auth_lab
from django.contrib.auth import authenticate
from django.contrib.auth.models import Group, Permission
from django.contrib.sessions.models import Session
from django.test import Client


def main() -> None:
    user = auth_lab.User.objects.get(username="maya")
    password = auth_lab.DEMO_PASSWORD
    assert user.password != password
    assert user.check_password(password)
    assert authenticate(username="maya", password="wrong") is None
    assert authenticate(username="maya", password=password).pk == user.pk

    browser = Client(enforce_csrf_checks=True)
    assert browser.get("/account/").status_code == 302
    assert browser.get("/directory/")["Location"] == "/accounts/login/?next=/directory/"
    assert browser.get("/accounts/login/").status_code == 200
    assert browser.post("/accounts/login/", {
        "username": "maya", "password": password,
    }).status_code == 403
    csrf = browser.cookies["csrftoken"].value
    assert browser.post("/accounts/login/", {
        "username": "maya", "password": "wrong", "csrfmiddlewaretoken": csrf,
    }).status_code == 200
    assert browser.get("/account/").status_code == 302
    response = browser.post("/accounts/login/", {
        "username": "maya", "password": password, "csrfmiddlewaretoken": csrf,
        "next": "https://outside.invalid/",
    })
    assert response.status_code == 302
    assert response["Location"] == "/account/"
    assert browser.get("/account/").status_code == 200
    assert browser.get("/directory/").status_code == 403
    assert not user.has_perm("auth.view_user")

    readers = Group.objects.create(name="Directory readers")
    permission = Permission.objects.get(content_type__app_label="auth", codename="view_user")
    readers.permissions.add(permission)
    user.groups.add(readers)
    assert not user.has_perm("auth.view_user")  # The earlier check cached a denial.
    user = auth_lab.User.objects.get(pk=user.pk)
    assert user.has_perm("auth.view_user")
    assert not user.is_staff
    assert browser.get("/directory/").content == b"maya"

    user.groups.clear()
    assert browser.get("/directory/").status_code == 403
    assert browser.get("/accounts/logout/").status_code == 405
    assert browser.post("/accounts/logout/").status_code == 403
    session_key = browser.cookies["sessionid"].value
    assert Session.objects.filter(session_key=session_key).exists()
    response = browser.post("/accounts/logout/", {
        "csrfmiddlewaretoken": browser.cookies["csrftoken"].value,
    })
    assert response.status_code == 302
    assert not Session.objects.filter(session_key=session_key).exists()
    assert browser.get("/account/").status_code == 302

    user.is_active = False
    user.save(update_fields=["is_active"])
    assert authenticate(username="maya", password=password) is None
    user.is_active = True
    user.save(update_fields=["is_active"])
    assert browser.login(username="maya", password=password)
    user.set_password("replacement-local-password-42!")
    user.save(update_fields=["password"])
    assert browser.get("/account/").status_code == 302
    print("PASS: passwords, sessions, permissions, CSRF, redirects, logout, deactivation")


if __name__ == "__main__":
    main()
