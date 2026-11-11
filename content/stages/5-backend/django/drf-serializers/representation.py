from django.conf import settings
from rest_framework import serializers

if not settings.configured:
    settings.configure(USE_I18N=False)

from rest_framework.renderers import JSONRenderer

class ReceiptSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    seats = serializers.IntegerField(min_value=1)
    delivery_note = serializers.CharField(write_only=True)

incoming = ReceiptSerializer(
    data={"id": 999, "seats": "2", "delivery_note": "Front desk"}
)
incoming.is_valid(raise_exception=True)
print(incoming.validated_data)
receipt = ReceiptSerializer(instance={"id": 7, **incoming.validated_data})
print(dict(receipt.data))
print(JSONRenderer().render(receipt.data).decode("utf-8"))
