from django.conf import settings
from rest_framework import serializers

if not settings.configured:
    settings.configure(USE_I18N=False)

class SeatSerializer(serializers.Serializer):
    seats = serializers.IntegerField(min_value=1, max_value=6)

form = SeatSerializer(data={"seats": "2"})
print(form.is_valid())
print(form.initial_data)
print(form.validated_data)
