from typing import Any
from django.conf import settings
from rest_framework import serializers

if not settings.configured:
    settings.configure(USE_I18N=False)

def check_window(attrs: dict[str, Any], current: dict[str, Any]) -> None:
    start = attrs.get("start_hour", current.get("start_hour"))
    end = attrs.get("end_hour", current.get("end_hour"))
    if start is None or end is None:
        raise ValueError("Both hours are needed.")
    if end <= start:
        raise ValueError("End must follow start.")

class WindowSerializer(serializers.Serializer):
    guest = serializers.CharField(max_length=40)
    start_hour = serializers.IntegerField(min_value=0, max_value=23)
    end_hour = serializers.IntegerField(min_value=0, max_value=23)

    def validate_guest(self, value: str) -> str:
        if value.casefold() == "robot":
            raise serializers.ValidationError("Choose a personal name.")
        return value

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        try:
            check_window(attrs, self.instance or {})
        except ValueError as error:
            raise serializers.ValidationError(str(error), code="window") from error
        return attrs

current = {"guest": "Ada", "start_hour": 9, "end_hour": 11}
bad = WindowSerializer(instance=current, data={"end_hour": 8}, partial=True)
print(bad.is_valid())
print({key: [str(error) for error in values] for key, values in bad.errors.items()})
print(bad.errors["non_field_errors"][0].code)
good = WindowSerializer(instance=current, data={"end_hour": 12}, partial=True)
good.is_valid(raise_exception=True)
print(good.validated_data)
print(current)
