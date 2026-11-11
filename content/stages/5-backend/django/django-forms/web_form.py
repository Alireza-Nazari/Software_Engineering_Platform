import django
from django import forms
from django.conf import settings

PAGE = """<!doctype html>
<html lang="en"><title>Reserve seats</title><body>
<h1>Reserve seats</h1>
<form method="post" action="/reserve/">
  {% csrf_token %}
  {{ form.non_field_errors }}
  {% for field in form %}
    <p>{{ field.label_tag }} {{ field }} {{ field.errors }}</p>
  {% endfor %}
  <button type="submit">Reserve</button>
</form>
</body></html>"""

settings.configure(
    SECRET_KEY="local-forms-demo-only",
    ROOT_URLCONF=__name__,
    ALLOWED_HOSTS=["testserver"],
    USE_I18N=False,
    INSTALLED_APPS=[],
    MIDDLEWARE=["django.middleware.csrf.CsrfViewMiddleware"],
    TEMPLATES=[{
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "OPTIONS": {"loaders": [
            ("django.template.loaders.locmem.Loader", {"reserve.html": PAGE})
        ]},
    }],
)
django.setup()

from django.http import HttpRequest, HttpResponse
from django.shortcuts import redirect, render
from django.test import Client
from django.urls import path
from django.views.decorators.http import require_http_methods


class SeatForm(forms.Form):
    seats = forms.IntegerField(min_value=1, max_value=4)


# A test probe, not durable storage. Production code calls its booking service here.
accepted: list[int] = []


@require_http_methods(["GET", "POST"])
def reserve(request: HttpRequest) -> HttpResponse:
    if request.method == "POST":
        form = SeatForm(request.POST)
        if form.is_valid():
            accepted.append(form.cleaned_data["seats"])
            return redirect("thanks")
    else:
        form = SeatForm(initial={"seats": 1})
    return render(request, "reserve.html", {"form": form})


def thanks(request: HttpRequest) -> HttpResponse:
    return HttpResponse("Reservation received.")


urlpatterns = [
    path("reserve/", reserve, name="reserve"),
    path("thanks/", thanks, name="thanks"),
]


if __name__ == "__main__":
    client = Client(enforce_csrf_checks=True)
    first = client.get("/reserve/")
    print("GET:", first.status_code, len(accepted))
    rejected = client.post("/reserve/", {"seats": "2"})
    print("missing token:", rejected.status_code, len(accepted))
    token = client.cookies["csrftoken"].value
    invalid = client.post("/reserve/", {"seats": "0", "csrfmiddlewaretoken": token})
    print("invalid:", invalid.status_code, b"Ensure this value" in invalid.content, len(accepted))
    valid = client.post("/reserve/", {"seats": "2", "csrfmiddlewaretoken": token})
    print("valid:", valid.status_code, valid.headers["Location"], accepted)
    receipt = client.get(valid.headers["Location"])
    print("receipt:", receipt.status_code, receipt.content.decode())
