from django import forms
from django.conf import settings

if not settings.configured:
    settings.configure(USE_I18N=False)


class SeatForm(forms.Form):
    seats = forms.IntegerField(min_value=1, max_value=4)


if __name__ == "__main__":
    form = SeatForm({"seats": "2"})
    if form.is_valid():
        print(form.data["seats"], type(form.data["seats"]).__name__)
        print(form.cleaned_data["seats"], type(form.cleaned_data["seats"]).__name__)
