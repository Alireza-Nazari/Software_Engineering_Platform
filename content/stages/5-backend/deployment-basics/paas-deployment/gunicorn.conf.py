"""Read PORT directly so the launcher need not expand shell variables."""

import os

from settings import load_settings

settings = load_settings(os.environ)
bind = f"0.0.0.0:{settings.port}"
workers = 1
accesslog = "-"
errorlog = "-"
