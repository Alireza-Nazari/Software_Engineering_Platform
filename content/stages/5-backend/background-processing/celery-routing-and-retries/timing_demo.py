"""Read actual Celery message headers using its in-process memory transport."""
from datetime import datetime, timedelta, timezone

from tasks import app, report

fixed_now = datetime(2030, 1, 1, 12, 0, tzinfo=timezone.utc)
app.now = lambda: fixed_now
report.apply_async(args=(5,), countdown=30)
report.apply_async(args=(5,), eta=fixed_now + timedelta(seconds=30))
with app.connection_for_read() as connection:
    with connection.SimpleQueue("bulk") as queue:
        for label in ("countdown", "eta"):
            message = queue.get(block=False)
            print(label, message.headers["eta"])
            message.ack()
print("executed: 0 (no worker)")
