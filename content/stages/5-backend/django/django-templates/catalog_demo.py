"""Run a file-backed Django page without opening a network socket."""

from pathlib import Path
from tempfile import TemporaryDirectory

import django
from django.conf import settings
from django.http import HttpRequest, HttpResponse
from django.shortcuts import render
from django.test import Client
from django.urls import path


def catalog(request: HttpRequest) -> HttpResponse:
    names = [] if request.GET.get("empty") == "1" else ["Tea & Cake"]
    if "name" in request.GET:  # lets a test supply its own product name
        names = [request.GET["name"]]
    context = {"title": "Catalog", "products": names}
    return render(request, "shop/catalog.html", context)


urlpatterns = [path("catalog/", catalog, name="catalog")]


def main() -> None:
    templates = {
        "shop/base.html": (
            '<!doctype html><html lang="en"><head><title>'
            '{% block title %}Shop{% endblock %}</title></head><body>'
            '<a href="{% url \'catalog\' %}">Catalog</a>'
            '<main>{% block content %}{% endblock %}</main></body></html>'
        ),
        "shop/catalog.html": (
            '{% extends "shop/base.html" %}'
            '{% block title %}{{ title }} | {{ block.super }}{% endblock %}'
            '{% block content %}<h1>{{ title }}</h1><ul>'
            '{% for name in products %}'
            '{% include "shop/card.html" with name=name only %}'
            '{% empty %}<li>No products yet.</li>{% endfor %}</ul>'
            '<p>Path: {{ request.path }}</p>{% endblock %}'
        ),
        "shop/card.html": "<li>{{ name }}</li>",
    }
    # Keep generated files beside this script; remove them after the demonstration.
    with TemporaryDirectory(prefix="template-demo-", dir=Path(__file__).parent) as folder:
        root = Path(folder)
        for name, source in templates.items():
            destination = root / name
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_text(source, encoding="utf-8")
        settings.configure(
            SECRET_KEY="local-template-demonstration-only",
            ROOT_URLCONF=__name__,
            ALLOWED_HOSTS=["testserver"],
            INSTALLED_APPS=[],
            MIDDLEWARE=[],
            TEMPLATES=[{
                "BACKEND": "django.template.backends.django.DjangoTemplates",
                "DIRS": [root],
                "APP_DIRS": True,
                "OPTIONS": {"context_processors": [
                    "django.template.context_processors.request",
                ]},
            }],
        )
        django.setup()
        client = Client()
        for url in ("/catalog/", "/catalog/?empty=1"):
            response = client.get(url)
            print(response.status_code, response["Content-Type"])
            print(response.content.decode("utf-8"))


if __name__ == "__main__":
    main()
