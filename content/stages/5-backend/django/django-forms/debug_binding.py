from django import forms
from django.conf import settings

if not settings.configured:
    settings.configure(USE_I18N=False)


class SeatForm(forms.Form):
    seats = forms.IntegerField(min_value=1)


if __name__ == "__main__":
    submitted: dict[str, str] = {}
    wrong = SeatForm(submitted or None)  # BUG: an empty submission becomes unbound.
    right = SeatForm(submitted)
    print("wrong:", wrong.is_bound, wrong.is_valid(), list(wrong.errors))
    print("right:", right.is_bound, right.is_valid(), list(right.errors))
