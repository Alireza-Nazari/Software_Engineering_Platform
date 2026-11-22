"""Settings for a local, single-app SQLite teaching project."""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
SECRET_KEY = "local-catalog-lesson-only"
INSTALLED_APPS = ["catalog"]
DATABASE_NAME = os.environ.get("CATALOG_DB", str(BASE_DIR / ".checks" / "catalog.sqlite3"))
if DATABASE_NAME != ":memory:":
    Path(DATABASE_NAME).parent.mkdir(parents=True, exist_ok=True)
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": DATABASE_NAME,
    }
}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
USE_TZ = True
