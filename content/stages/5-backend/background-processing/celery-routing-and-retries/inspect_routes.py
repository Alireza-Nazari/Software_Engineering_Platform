"""Inspect Celery's real router without starting a broker or worker."""
from tasks import app

for name in ("lesson.receipt", "lesson.report", "lesson.audit"):
    route = app.amqp.router.route({}, name)
    print(f"{name} -> {route['queue'].name}")
route = app.amqp.router.route({"queue": "bulk"}, "lesson.receipt")
print(f"explicit override -> {route['queue'].name}")
