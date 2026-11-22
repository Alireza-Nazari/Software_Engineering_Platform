import django
from django import forms
from django.conf import settings
from django.core.exceptions import ValidationError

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


# This single-process test probe is not durable or safe for concurrent requests.
accepted: list[int] = []


def reserve_seats(seats: int) -> bool:
    if sum(accepted) + seats > 4:
        return False
    accepted.append(seats)
    return True


@require_http_methods(["GET", "POST"])
def reserve(request: HttpRequest) -> HttpResponse:
    if request.method == "POST":
        form = SeatForm(request.POST)
        if form.is_valid():
            if reserve_seats(form.cleaned_data["seats"]):
                return redirect("thanks")
            form.add_error(None, ValidationError("Not enough seats remain.", code="sold_out"))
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
    # Put the token in a header so the POST's field mapping really is empty.
    empty = client.post("/reserve/", {}, headers={"X-CSRFToken": token})
    print("empty:", empty.status_code, b"This field is required." in empty.content, len(accepted))
    invalid = client.post("/reserve/", {"seats": "0", "csrfmiddlewaretoken": token})
    print("invalid:", invalid.status_code, b"Ensure this value" in invalid.content, len(accepted))
    print("input kept:", b'value="0"' in invalid.content)
    valid = client.post("/reserve/", {"seats": "2", "csrfmiddlewaretoken": token})
    print("valid:", valid.status_code, valid.headers["Location"], accepted)
    receipt = client.get(valid.headers["Location"])
    print("receipt:", receipt.status_code, receipt.content.decode())
    refreshed = client.get(valid.headers["Location"])
    print("refresh:", refreshed.status_code, accepted)
    conflict = client.post("/reserve/", {"seats": "3", "csrfmiddlewaretoken": token})
    print("conflict:", conflict.status_code, b"Not enough seats remain." in conflict.content, accepted)
