import django
from django import forms
from django.conf import settings

settings.configure(
    USE_I18N=False,
    INSTALLED_APPS=[],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
)
django.setup()

from django.db import connection, models


class Booking(models.Model):
    name = models.CharField(max_length=40)
    approved = models.BooleanField(default=False)

    class Meta:
        app_label = "forms_lab"


class BookingForm(forms.ModelForm):
    class Meta:
        model = Booking
        fields = ["name"]


if __name__ == "__main__":
    with connection.schema_editor() as editor:
        editor.create_model(Booking)
    form = BookingForm({"name": "  Ada  ", "approved": "on"})
    print("valid:", form.is_valid(), list(form.fields))
    draft: Booking = form.save(commit=False)
    print("before:", draft.pk, draft.name, draft.approved, Booking.objects.count())
    draft.save()
    edit = BookingForm({"name": "Ada Lovelace"}, instance=draft)
    if edit.is_valid():
        edit.save()
    draft.refresh_from_db()
    print("after:", Booking.objects.count(), draft.name, draft.approved)
