from django import forms
from django.conf import settings

if not settings.configured:
    settings.configure(USE_I18N=False)


class SeatForm(forms.Form):
    seats = forms.IntegerField(min_value=1, max_value=4)


if __name__ == "__main__":
    blank = SeatForm(initial={"seats": 2})
    empty = SeatForm({})
    valid = SeatForm({"seats": "2"})
    print("blank:", blank.is_bound, blank.is_valid(), bool(blank.errors))
    print("empty:", empty.is_bound, empty.is_valid(), empty.has_error("seats", "required"))
    print("valid:", valid.is_valid(), valid.cleaned_data)
    print("raw:", valid.data["seats"], type(valid.data["seats"]).__name__)
    print("clean:", valid.cleaned_data["seats"], type(valid.cleaned_data["seats"]).__name__)
