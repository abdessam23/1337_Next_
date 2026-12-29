"""Exercise recruiter submission/approval in a disposable in-memory database.
Run with a Python environment containing the project's Django dependencies.
This does not use the local database, SMTP, Redis or AI provider.
"""

import sys
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend" / "project"))
from django.conf import settings

settings.configure(
    SECRET_KEY="isolated-recruiter-contract-test",
    INSTALLED_APPS=[
        "django.contrib.auth",
        "django.contrib.contenttypes",
        "auth_app",
        "profiles",
        "adminpanel",
    ],
    DATABASES={"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": ":memory:"}},
    AUTH_USER_MODEL="auth_app.User",
    DEFAULT_AUTO_FIELD="django.db.models.BigAutoField",
    MIGRATION_MODULES={
        name: None
        for name in ["auth", "contenttypes", "auth_app", "profiles", "adminpanel"]
    },
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    DEFAULT_FROM_EMAIL="test@example.invalid",
    FRONTEND_URL="http://testserver",
    ALLOWED_HOSTS=["testserver"],
    USE_TZ=True,
    REST_FRAMEWORK={
        "DEFAULT_AUTHENTICATION_CLASSES": [],
        "DEFAULT_THROTTLE_CLASSES": [],
    },
    ROOT_URLCONF="adminpanel.urls",
    TEMPLATES=[
        {"BACKEND": "django.template.backends.django.DjangoTemplates", "APP_DIRS": True}
    ],
)
import django

django.setup()
from django.core.management import call_command

call_command("migrate", run_syncdb=True, verbosity=0)
from adminpanel.models import AdminAuditLog
from adminpanel.views import CEOApproveView, InactiveCEOListView
from auth_app.models import User
from auth_app.views import RegisterView
from django.contrib.auth import authenticate
from profiles.models import StudentProfile
from rest_framework.test import APIRequestFactory, force_authenticate

factory = APIRequestFactory()


def invoke(view, method, data=None, actor=None, pk=None):
    request = getattr(factory, method)("/", data or {}, format="json")
    if actor:
        force_authenticate(request, user=actor)
    return view.as_view()(request, **({"pk": pk} if pk is not None else {}))

body = {
    "username": "recruiter_test",
    "email": "recruiter@example.invalid",
    "password": "TestPass-for-approval-894!",
    "company_name": "Test company",
    "role": "CEO",
}

response = invoke(RegisterView, "post", body)
assert response.status_code == 201, response.data
assert "password" not in response.data
user = User.objects.get(username=body["username"])
assert user.role == "CEO" and not user.is_active and not user.ceoprofile.verified
assert (
    user.check_password(body["password"])
    and not StudentProfile.objects.filter(user=user).exists()
)
assert authenticate(username=user.username, password=body["password"]) is None
admin = User.objects.create_user(
    "admin_test", "admin@example.invalid", "test", role="ADMIN", is_staff=True
)
queue = invoke(InactiveCEOListView, "get", actor=admin)
assert queue.status_code == 200 and queue.data["results"][0]["id"] == user.id
assert invoke(CEOApproveView, "post", actor=user, pk=user.id).status_code == 403
assert invoke(CEOApproveView, "post", actor=admin, pk=99999).status_code == 404
assert invoke(InactiveCEOListView, "get").status_code in (401, 403)
with patch("django.core.mail.send_mail", side_effect=RuntimeError("test SMTP failure")):
    response = invoke(CEOApproveView, "post", actor=admin, pk=user.id)
assert response.status_code == 200 and response.data["email_sent"] is False
user.refresh_from_db()
assert user.is_active and user.ceoprofile.verified
assert authenticate(username=user.username, password=body["password"]) is not None
assert invoke(InactiveCEOListView, "get", actor=admin).data["count"] == 0
assert invoke(CEOApproveView, "post", actor=admin, pk=user.id).status_code == 400
assert (
    AdminAuditLog.objects.filter(action="approve_recruiter", actor=admin).count() == 1
)
assert invoke(RegisterView, "post", body).status_code == 400
assert (
    invoke(
        RegisterView,
        "post",
        {
            **body,
            "username": "no_company",
            "email": "empty@example.invalid",
            "company_name": "",
        },
    ).status_code
    == 400
)
assert (
    invoke(
        RegisterView,
        "post",
        {
            **body,
            "username": "bad_role",
            "email": "role@example.invalid",
            "role": "ADMIN",
        },
    ).status_code
    == 400
)
student = invoke(
    RegisterView,
    "post",
    {
        "username": "student_test",
        "email": "student@example.invalid",
        "password": body["password"],
    },
 )

assert student.status_code == 201, student.data
assert StudentProfile.objects.filter(user__username="student_test").exists()
print(
    "PASS: registration -> inactive CEO -> admin queue -> approval -> login; permissions, email failure, duplicate/invalid signup, student regression. In-memory schema only; migrations not tested."
)
