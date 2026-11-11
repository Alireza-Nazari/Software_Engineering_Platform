from django.apps import AppConfig


class NoticeConfig(AppConfig):
    name = "notice_app"
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self) -> None:
        from .signals import register_receivers

        register_receivers()
