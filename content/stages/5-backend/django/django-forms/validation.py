from typing import Any

from django import forms
from django.conf import settings
from django.core.exceptions import ValidationError

if not settings.configured:
    settings.configure(USE_I18N=False)


def reject_reserved(value: str) -> None:
    if value.upper() == "STAFF":
        raise ValidationError("Choose a public code.", code="reserved")


class WorkshopForm(forms.Form):
    code = forms.CharField(max_length=12, validators=[reject_reserved])
    seats = forms.IntegerField(min_value=1, max_value=4)
    guests = forms.IntegerField(min_value=0, max_value=3)

    def clean_code(self) -> str:
        code: str = self.cleaned_data["code"]
        return code.upper()

    def clean(self) -> dict[str, Any]:
        cleaned = super().clean() or {}
        seats = cleaned.get("seats")
        guests = cleaned.get("guests")
        if seats is not None and guests is not None and guests >= seats:
            self.add_error(
                "guests",
                ValidationError("Leave one seat for yourself.", code="guest_limit"),
            )
        return cleaned


if __name__ == "__main__":
    good = WorkshopForm({"code": " lab ", "seats": "3", "guests": "2"})
    print("good:", good.is_valid(), good.cleaned_data)
    crowded = WorkshopForm({"code": "lab", "seats": "2", "guests": "2"})
    print("crowded:", crowded.is_valid(), crowded.has_error("guests", "guest_limit"))
    print("remaining:", sorted(crowded.cleaned_data))
    broken = WorkshopForm({"code": "staff", "seats": "many", "guests": "0"})
    print("broken:", broken.is_valid(), sorted(broken.errors))
