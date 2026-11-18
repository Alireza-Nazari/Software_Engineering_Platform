from django.db import models


class Report(models.Model):
    # Treat this small input snapshot as immutable after creation.
    amounts = models.JSONField()
    total_cents = models.BigIntegerField(null=True)
    ready = models.BooleanField(default=False)
