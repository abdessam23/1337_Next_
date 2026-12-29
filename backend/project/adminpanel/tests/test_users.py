from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

User = get_user_model()


class BaseTest(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_superuser(
            username="admin", email="admin@example.com", password="admin123"
        )
        self.student = User.objects.create_user(
            username="student",
            email="student@example.com",
            password="pass12345",
            role="STUDENT",
        )
        self.ceo = User.objects.create_user(
            username="ceo", email="ceo@example.com", password="pass12345", role="CEO"
        )


class UserPermissionTests(BaseTest):
    def test_users_list_anon(self):
        self.assertEqual(self.client.get("/api/admin/users/").status_code, 401)

    def test_users_list_student(self):
        self.client.force_authenticate(self.student)
        self.assertEqual(self.client.get("/api/admin/users/").status_code, 403)

    def test_users_list_ceo(self):
        self.client.force_authenticate(self.ceo)
        self.assertEqual(self.client.get("/api/admin/users/").status_code, 403)

    def test_users_list_admin(self):
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.get("/api/admin/users/").status_code, 200)


class UserListTests(BaseTest):
    def test_search_username(self):
        self.client.force_authenticate(self.admin)
        res = self.client.get("/api/admin/users/?search=student")
        self.assertEqual(res.status_code, 200)
        self.assertGreaterEqual(len(res.data.get("results", res.data)), 1)


class AuditLogTests(BaseTest):
    def test_audit_log_admin(self):
        self.client.force_authenticate(self.admin)
        res = self.client.get("/api/admin/audit-log/")
        self.assertEqual(res.status_code, 200)
