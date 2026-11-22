from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    initial = True
    dependencies = []
    operations = [
        migrations.CreateModel(
            name="Author",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=80)),
            ],
        ),
        migrations.CreateModel(
            name="Book",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("title", models.CharField(max_length=120)),
                ("isbn", models.CharField(max_length=20, unique=True)),
                ("stock", models.IntegerField(default=0)),
                ("author", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="books", to="catalog.author")),
            ],
            options={
                "constraints": [models.CheckConstraint(condition=models.Q(stock__gte=0), name="stock_nonnegative")],
            },
        ),
    ]
