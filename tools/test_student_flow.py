"""Run student API tests with real migrations and isolated local services."""

import os
import sys
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "backend" / "project"))
os.environ.update(
    DJANGO_SETTINGS_MODULE="core.settings",
    DJANGO_DB_ENGINE="sqlite",
    DJANGO_DEBUG="1",
    DJANGO_SECRET_KEY="student-contract-test-only-not-a-real-secret",
    GEMINI_API_KEY="offline-test-placeholder",
)
from django.conf import settings

settings.DATABASES = {
    "default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}
}
settings.CACHES = {
    "default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}
}
settings.EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
settings.PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
settings.CELERY_BROKER_URL = "memory://"
settings.CELERY_RESULT_BACKEND = "cache+memory://"
import django

django.setup()
from django.test.runner import DiscoverRunner

with tempfile.TemporaryDirectory() as media:
    settings.MEDIA_ROOT = media
    failures = DiscoverRunner(verbosity=2, interactive=False).run_tests(
        sys.argv[1:]
        or [
            "profiles.test_student_flow",
            "profiles.test_ceo_dashboard",
            "profiles.tests",
        ]
    )
raise SystemExit(bool(failures))
