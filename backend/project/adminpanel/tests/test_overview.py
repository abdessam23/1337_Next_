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


class PermissionTests(BaseTest):
    def test_overview_anon(self):
        res = self.client.get("/api/admin/overview/")
        self.assertEqual(res.status_code, 401)

    def test_overview_student(self):
        self.client.force_authenticate(self.student)
        res = self.client.get("/api/admin/overview/")
        self.assertEqual(res.status_code, 403)

    def test_overview_ceo(self):
        self.client.force_authenticate(self.ceo)
        res = self.client.get("/api/admin/overview/")
        self.assertEqual(res.status_code, 403)

    def test_overview_admin(self):
        self.client.force_authenticate(self.admin)
        res = self.client.get("/api/admin/overview/")
        self.assertEqual(res.status_code, 200)


class OverviewTests(BaseTest):
    def test_overview_numbers(self):
        self.client.force_authenticate(self.admin)
        res = self.client.get("/api/admin/overview/")
        self.assertIn("total_users", res.data)
        self.assertIn("pending_reports", res.data)
