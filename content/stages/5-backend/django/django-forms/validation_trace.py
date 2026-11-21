from typing import Any

from django import forms
from django.conf import settings

if not settings.configured:
    settings.configure(USE_I18N=False)


events: list[str] = []


def record_validator(value: int) -> None:
    events.append(f"validator({value})")


class TraceForm(forms.Form):
    seats = forms.IntegerField(validators=[record_validator])

    def clean_seats(self) -> int:
        events.append("clean_seats")
        seats: int = self.cleaned_data["seats"]
        return seats

    def clean(self) -> dict[str, Any]:
        events.append("clean")
        return super().clean() or {}


if __name__ == "__main__":
    form = TraceForm({"seats": "2"})
    print("bound:", form.is_bound, events)
    print("errors:", bool(form.errors), events)
    events.clear()
    print("again:", form.is_valid(), events)
    invalid = TraceForm({"seats": "many"})
    print("invalid:", invalid.is_valid(), events)
    form.fields["seats"].label = "Your seats"
    print("labels:", form.fields["seats"].label, TraceForm().fields["seats"].label)
