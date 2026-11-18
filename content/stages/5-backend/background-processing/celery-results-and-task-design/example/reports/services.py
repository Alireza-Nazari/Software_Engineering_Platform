from django.db import transaction

from .models import Report
from .tasks import build_report


def request_report(amounts: list[int]) -> int:
    with transaction.atomic():
        report = Report.objects.create(amounts=amounts)
        build_report.delay_on_commit(report.pk)
    return int(report.pk)
