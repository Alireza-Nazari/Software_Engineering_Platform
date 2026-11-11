from functools import partial

from django.db import transaction
from django.db.models.signals import post_save

from .models import Note

# A test recorder standing in for an optional external notification.
delivered: list[str] = []


def note_saved(
    sender: type[Note],
    instance: Note,
    created: bool,
    raw: bool,
    using: str,
    **kwargs: object,
) -> None:
    if raw or not created:
        return
    transaction.on_commit(partial(delivered.append, instance.text), using=using)


def register_receivers() -> None:
    post_save.connect(
        note_saved,
        sender=Note,
        dispatch_uid="notice_app.note_saved",
    )
