from types import SimpleNamespace

import django
from django.conf import settings

settings.configure(
    INSTALLED_APPS=[],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
    USE_I18N=False,
    DEFAULT_AUTO_FIELD="django.db.models.AutoField",
)
django.setup()

from django.db import connection, models
from rest_framework import serializers

class Owner(models.Model):
    name = models.CharField(max_length=40)

    class Meta:
        app_label = "context_lab"

class Booking(models.Model):
    guest = models.CharField(max_length=40)
    owner = models.ForeignKey(Owner, on_delete=models.PROTECT)

    class Meta:
        app_label = "context_lab"

class OwnedBookingSerializer(serializers.ModelSerializer):
    owner = serializers.HiddenField(default=serializers.CurrentUserDefault())
    label = serializers.SerializerMethodField()

    class Meta:
        model = Booking
        fields = ["id", "guest", "owner", "label"]

    def get_label(self, obj: Booking) -> str:
        return f"{obj.guest} (owner {obj.owner.name})"

class PickOwnerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Booking
        fields = ["id", "guest", "owner"]

    def get_fields(self):
        fields = super().get_fields()
        caller = self.context["request"].user
        fields["owner"].queryset = Owner.objects.filter(pk=caller.pk)
        return fields

with connection.schema_editor() as editor:
    editor.create_model(Owner)
    editor.create_model(Booking)

ada = Owner.objects.create(name="Ada")
bob = Owner.objects.create(name="Bob")
request = SimpleNamespace(user=ada)

forged = {"guest": "Lin", "owner": bob.pk}
owned = OwnedBookingSerializer(data=forged, context={"request": request})
owned.is_valid(raise_exception=True)
booking = owned.save()
print(booking.owner.name, owned.data["label"])

pick = PickOwnerSerializer(data=forged, context={"request": request})
print(pick.is_valid(), [str(e) for e in pick.errors["owner"]])
print(PickOwnerSerializer(data={"guest": "Lin", "owner": ada.pk}, context={"request": request}).is_valid())
