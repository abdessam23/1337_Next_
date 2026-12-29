from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

User = get_user_model()


class RulesTest(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_superuser(
            username="admin", email="admin@example.com", password="admin123"
        )
        self.staff = User.objects.create_user(
            username="staff",
            email="staff@example.com",
            password="pass12345",
            role="STUDENT",
            is_staff=True,
        )
        self.target = User.objects.create_user(
            username="target",
            email="target@example.com",
            password="pass12345",
            role="STUDENT",
        )

    def test_admin_cannot_suspend_self(self):
        self.client.force_authenticate(self.admin)
        res = self.client.patch(
            f"/api/admin/users/{self.admin.id}/update/",
            {"is_active": False},
            format="json",
        )
        self.assertIn(res.status_code, (400, 403))

    def test_admin_cannot_demote_self(self):
        self.client.force_authenticate(self.admin)
        res = self.client.patch(
            f"/api/admin/users/{self.admin.id}/update/",
            {"role": "STUDENT"},
            format="json",
        )
        self.assertIn(res.status_code, (400, 403))

    def test_staff_cannot_grant_admin(self):
        self.client.force_authenticate(self.staff)
        res = self.client.patch(
            f"/api/admin/users/{self.target.id}/update/",
            {"role": "ADMIN"},
            format="json",
        )
        self.assertIn(res.status_code, (400, 403))

    def test_superuser_can_grant_admin(self):
        self.client.force_authenticate(self.admin)
        res = self.client.patch(
            f"/api/admin/users/{self.target.id}/update/",
            {"role": "ADMIN"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)

    def test_last_superuser_protected(self):
        self.client.force_authenticate(self.admin)
        # demote last superuser
        res = self.client.patch(
            f"/api/admin/users/{self.admin.id}/update/",
            {"role": "STUDENT", "is_staff": False},
            format="json",
        )
        self.assertIn(res.status_code, (400, 403))

    def test_delete_self_or_superuser(self):
        self.client.force_authenticate(self.admin)
        res = self.client.delete(f"/api/admin/users/{self.admin.id}/delete/")
        self.assertIn(res.status_code, (400, 403))

    def test_no_password_hash(self):
        self.client.force_authenticate(self.admin)
        res = self.client.get("/api/admin/users/")
        self.assertNotIn("password", str(res.data))

    def test_suspend_reactivate(self):
        self.client.force_authenticate(self.admin)
        self.client.patch(
            f"/api/admin/users/{self.target.id}/update/",
            {"is_active": False},
            format="json",
        )
        self.target.refresh_from_db()
        self.assertFalse(self.target.is_active)
        self.client.patch(
            f"/api/admin/users/{self.target.id}/update/",
            {"is_active": True},
            format="json",
        )
        self.target.refresh_from_db()
        self.assertTrue(self.target.is_active)

    def test_audit_log_created(self):
        self.client.force_authenticate(self.admin)
        before = self.client.get("/api/admin/audit-log/").data.get("count", 0)
        self.client.patch(
            f"/api/admin/users/{self.target.id}/update/",
            {"is_active": False},
            format="json",
        )
        after = self.client.get("/api/admin/audit-log/").data.get("count", 0)
        self.assertGreater(after, before)
