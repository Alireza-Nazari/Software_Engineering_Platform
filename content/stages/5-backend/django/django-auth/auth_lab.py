"""Disposable Django 5.2 lab. Import in a fresh Python process, never a real app."""

import django
from django.conf import settings

LOGIN_TEMPLATE = """<!doctype html>
<html lang="en"><title>Sign in</title><body>
<h1>Sign in</h1>
<form method="post">
  {% csrf_token %}
  {{ form.as_p }}
  <input type="hidden" name="next" value="{{ next }}">
  <button type="submit">Sign in</button>
</form>
</body></html>"""

ACCOUNT_TEMPLATE = """<!doctype html>
<html lang="en"><title>Account</title><body>
<h1>Hello, {{ request.user.username }}</h1>
<form method="post" action="{% url 'logout' %}">
  {% csrf_token %}
  <button type="submit">Sign out</button>
</form>
</body></html>"""

settings.configure(
    SECRET_KEY="local-disposable-auth-lesson-only",
    DEBUG=False,
    ALLOWED_HOSTS=["testserver"],
    ROOT_URLCONF=__name__,
    INSTALLED_APPS=[
        "django.contrib.auth",
        "django.contrib.contenttypes",
        "django.contrib.sessions",
    ],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
    MIDDLEWARE=[
        "django.contrib.sessions.middleware.SessionMiddleware",
        "django.middleware.csrf.CsrfViewMiddleware",
        "django.contrib.auth.middleware.AuthenticationMiddleware",
    ],
    TEMPLATES=[{
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "OPTIONS": {
            "context_processors": ["django.template.context_processors.request"],
            "loaders": [("django.template.loaders.locmem.Loader", {
                "registration/login.html": LOGIN_TEMPLATE,
                "account.html": ACCOUNT_TEMPLATE,
            })],
        },
    }],
    LOGIN_URL="/accounts/login/",
    LOGIN_REDIRECT_URL="/account/",
    LOGOUT_REDIRECT_URL="/accounts/login/",
    USE_TZ=True,
)
django.setup()

# Model imports must wait until Django's app registry is ready.
from django.contrib.auth import get_user_model
from django.contrib.auth.decorators import login_required, permission_required
from django.contrib.auth.views import LoginView, LogoutView
from django.core.management import call_command
from django.http import HttpRequest, HttpResponse
from django.template.response import TemplateResponse
from django.urls import path


@login_required
def account(request: HttpRequest) -> HttpResponse:
    return TemplateResponse(request, "account.html")


@login_required
@permission_required("auth.view_user", raise_exception=True)
def directory(request: HttpRequest) -> HttpResponse:
    names = get_user_model().objects.order_by("username").values_list("username", flat=True)
    return HttpResponse(", ".join(names), content_type="text/plain")


urlpatterns = [
    path("accounts/login/", LoginView.as_view(), name="login"),
    path("accounts/logout/", LogoutView.as_view(), name="logout"),
    path("account/", account, name="account"),
    path("directory/", directory, name="directory"),
]

call_command("migrate", verbosity=0, interactive=False)
User = get_user_model()
DEMO_PASSWORD = "local-example-forest-42!"
User.objects.create_user(username="maya", password=DEMO_PASSWORD)

if __name__ == "__main__":
    call_command("check", verbosity=0)
    print("Lab ready:", User.objects.count(), "user")
