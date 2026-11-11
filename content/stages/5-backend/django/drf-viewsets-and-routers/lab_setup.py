"""Local, in-process teaching setup; never use these settings for a server."""

import django
from django.conf import settings


def setup(urlconf: str) -> None:
    if not settings.configured:
        settings.configure(
            SECRET_KEY="local-routing-lab",
            ROOT_URLCONF=urlconf,
            ALLOWED_HOSTS=["testserver"],
            INSTALLED_APPS=["rest_framework"],
            DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
            MIDDLEWARE=[],
            REST_FRAMEWORK={
                "DEFAULT_AUTHENTICATION_CLASSES": [],
                "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.AllowAny"],
                "UNAUTHENTICATED_USER": None,
                "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
            },
        )
        django.setup()
