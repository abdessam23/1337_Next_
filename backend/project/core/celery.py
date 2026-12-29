import os

from celery import Celery

# 1. Point Celery to Django's settings
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "core.settings")

# 2. Instantiate the Celery application
app = Celery("core")

# 3. Pull Celery configurations from Django settings.py
app.config_from_object("django.conf:settings", namespace="CELERY")

# 4. Auto-discover tasks across all installed Django apps
app.autodiscover_tasks()
