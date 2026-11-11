from typing import Any
from django.conf import settings
from rest_framework import serializers

if not settings.configured:
    settings.configure(USE_I18N=False)

def apply_patch(
    instance: dict[str, Any], validated_data: dict[str, Any]
) -> dict[str, Any]:
    instance.update(validated_data)
    return instance

class BookingSerializer(serializers.Serializer):
    guest = serializers.CharField()
    seats = serializers.IntegerField(min_value=1, max_value=6)
    owner = serializers.CharField(read_only=True)

    def create(self, validated_data: dict[str, Any]) -> dict[str, Any]:
        return dict(validated_data)

    def update(
        self, instance: dict[str, Any], validated_data: dict[str, Any]
    ) -> dict[str, Any]:
        return apply_patch(instance, validated_data)

new = BookingSerializer(data={"guest": "Ada", "seats": "2", "owner": "Mallory"})
new.is_valid(raise_exception=True)
booking = new.save(owner="staff")
change = BookingSerializer(instance=booking, data={"seats": 3}, partial=True)
change.is_valid(raise_exception=True)
print(change.validated_data)
updated = change.save()
print(updated is booking)
print(dict(change.data))

early = BookingSerializer(data={"guest": "Lin", "seats": 1})
early.is_valid(raise_exception=True)
early.data
try:
    early.save()
except AssertionError as error:
    print(str(error).split(".If")[0] + ".")
