"""Demonstrate module reuse and the difference between lookup and capture."""

import app_settings
import app_settings as second_import
from app_settings import DEFAULT as captured_default

print(app_settings is second_import)
print(app_settings.DEFAULT is captured_default)
app_settings.DEFAULT = app_settings.Settings(timeout=9)
print(app_settings.DEFAULT.timeout, captured_default.timeout)
print(app_settings.Settings() is app_settings.DEFAULT)
