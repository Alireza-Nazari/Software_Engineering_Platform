from django.apps.registry import Apps
from django.db import migrations
from django.db.backends.base.schema import BaseDatabaseSchemaEditor


def feature_python(apps: Apps, schema_editor: BaseDatabaseSchemaEditor) -> None:
    Book = apps.get_model("catalog", "Book")
    Book.objects.using(schema_editor.connection.alias).filter(
        title__startswith="Python"
    ).update(featured=True)


class Migration(migrations.Migration):
    dependencies = [("catalog", "0002_book_featured")]
    # Deliberately irreversible: earlier featured values are not recorded.
    operations = [migrations.RunPython(feature_python)]
