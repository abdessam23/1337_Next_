"""Report API regression suite using real migrations and an isolated SQLite test DB."""

import sys
import types
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend" / "project"))
from django.conf import settings

settings.configure(
    SECRET_KEY="isolated-report-tests",
    INSTALLED_APPS=[
        "django.contrib.auth",
        "django.contrib.contenttypes",
        "django.contrib.sessions",
        "auth_app",
        "profiles",
        "adminpanel",
    ],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
    AUTH_USER_MODEL="auth_app.User",
    DEFAULT_AUTO_FIELD="django.db.models.BigAutoField",
    ROOT_URLCONF="report_test_urls",
    USE_TZ=True,
    ALLOWED_HOSTS=["testserver"],
    PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"],
    REST_FRAMEWORK={"DEFAULT_AUTHENTICATION_CLASSES": []},
)
import django

django.setup()
from django.urls import include, path

urls = types.ModuleType("report_test_urls")
urls.urlpatterns = [
    path("api/reports/", include("profiles.report_urls")),
    path("api/profiles/", include("profiles.urls")),
    path("api/admin/", include("adminpanel.urls")),
]
sys.modules["report_test_urls"] = urls
from django.test.runner import DiscoverRunner

failures = DiscoverRunner(verbosity=1).run_tests(
    ["profiles.test_reports", "profiles.test_report_delivery"]
)
sys.exit(bool(failures))
