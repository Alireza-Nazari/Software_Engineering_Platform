from celery import shared_task

from .models import Report


@shared_task
def build_report(report_id: int) -> int:
    report = Report.objects.get(pk=report_id)
    total = sum(report.amounts)
    # One conditional database write; duplicates cannot add a second effect.
    Report.objects.filter(pk=report_id, ready=False).update(
        total_cents=total, ready=True
    )
    return report_id
