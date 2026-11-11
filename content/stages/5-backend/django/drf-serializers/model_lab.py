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
from django.test.utils import CaptureQueriesContext
from rest_framework import serializers

class Owner(models.Model):
    name = models.CharField(max_length=40)

    class Meta:
        app_label = "serializer_lab"

class Booking(models.Model):
    guest = models.CharField(max_length=40)
    seats = models.PositiveIntegerField()
    owner = models.ForeignKey(Owner, on_delete=models.PROTECT)
    internal_note = models.TextField(default="Staff only")

    class Meta:
        app_label = "serializer_lab"

class BookingSerializer(serializers.ModelSerializer):
    seats = serializers.IntegerField(min_value=1, max_value=6)
    owner_name = serializers.CharField(source="owner.name", read_only=True)

    class Meta:
        model = Booking
        fields = ["id", "guest", "seats", "owner", "owner_name"]
        read_only_fields = ["id"]

class OwnerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Owner
        fields = ["id", "name"]

class BookingReadSerializer(serializers.ModelSerializer):
    owner = OwnerSerializer(read_only=True)

    class Meta:
        model = Booking
        fields = ["id", "guest", "seats", "owner"]

with connection.schema_editor() as editor:
    editor.create_model(Owner)
    editor.create_model(Booking)

owner = Owner.objects.create(name="Ada")
writer = BookingSerializer(data={"guest": "Lin", "seats": "2", "owner": owner.pk})
writer.fields["owner"].queryset = Owner.objects.filter(pk=owner.pk)
writer.is_valid(raise_exception=True)
print(type(writer.validated_data["owner"]).__name__)
booking = writer.save()
print(dict(BookingReadSerializer(instance=booking).data))
Booking.objects.create(guest="Sam", seats=1, owner=owner)

with CaptureQueriesContext(connection) as plain:
    plain_data = BookingSerializer(Booking.objects.order_by("id"), many=True).data
with CaptureQueriesContext(connection) as joined:
    joined_data = BookingSerializer(
        Booking.objects.select_related("owner").order_by("id"), many=True
    ).data
print("queries:", len(plain), len(joined))
print("same output:", plain_data == joined_data)
print("internal note exposed:", "internal_note" in joined_data[0])

class NestedWriteSerializer(serializers.ModelSerializer):
    owner = OwnerSerializer()

    class Meta:
        model = Booking
        fields = ["guest", "seats", "owner"]

nested = NestedWriteSerializer(data={"guest": "Zed", "seats": 1, "owner": {"name": "New"}})
nested.is_valid(raise_exception=True)
try:
    nested.save()
except AssertionError as error:
    print(str(error).splitlines()[0])
