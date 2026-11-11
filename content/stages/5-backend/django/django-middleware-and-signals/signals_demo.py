"""Exercise app startup, commits, rollbacks, and bulk writes in memory."""

import django
from django.conf import settings


def main() -> None:
    settings.configure(
        INSTALLED_APPS=["notice_app.apps.NoticeConfig"],
        DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
    )
    django.setup()

    from django.apps import apps
    from django.db import connection, transaction

    from notice_app.models import Note
    from notice_app.signals import delivered

    # Startup can repeat in tests. Reconnecting the same module-level function
    # to the same sender is a no-op; dispatch_uid is extra protection.
    apps.get_app_config("notice_app").ready()
    with connection.schema_editor() as editor:
        editor.create_model(Note)

    with transaction.atomic():
        note = Note.objects.create(text="keep")
        print("inside:", delivered)
    print("committed:", delivered)

    note.text = "edited"
    note.save()
    print("after update:", delivered)

    try:
        with transaction.atomic():
            Note.objects.create(text="discard")
            raise ValueError("cancel this transaction")
    except ValueError:
        print("rolled back:", delivered)

    Note.objects.bulk_create([Note(text="bulk")])
    Note.objects.filter(pk=note.pk).update(text="changed directly")
    print("after bulk writes:", delivered)
    print("rows:", Note.objects.count())


if __name__ == "__main__":
    main()
