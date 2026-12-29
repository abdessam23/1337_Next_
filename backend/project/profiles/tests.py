from tempfile import TemporaryDirectory

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework.test import APITestCase

from .models import CEOProfile, StudentProfile

User = get_user_model()


class ProfileIntegrationTests(APITestCase):
    def setUp(self):
        self.student = User.objects.create_user(
            username="student",
            email="student@example.com",
            password="test-password",
            role="STUDENT",
        )
        self.other = User.objects.create_user(
            username="other",
            email="other@example.com",
            password="test-password",
            role="STUDENT",
        )
        self.profile = StudentProfile.objects.create(user=self.student)
        self.client.force_authenticate(self.student)

    def test_student_can_read_update_and_upload_without_transferring_ownership(self):
        with TemporaryDirectory() as media, override_settings(MEDIA_ROOT=media):
            response = self.client.patch(
                "/api/profiles/student/profile/",
                {
                    "profile_details": "Looking for an internship.",
                    "user": self.other.pk,
                    "cv_file": SimpleUploadedFile(
                        "cv.pdf", b"%PDF-1.4\nTest CV", content_type="application/pdf"
                    ),
                },
                format="multipart",
            )
            self.assertEqual(response.status_code, 200)
            self.profile.refresh_from_db()
            self.assertEqual(self.profile.user_id, self.student.pk)
            self.assertEqual(self.profile.profile_details, "Looking for an internship.")
            self.assertTrue(
                self.profile.cv_file.storage.exists(self.profile.cv_file.name)
            )
            self.assertEqual(
                self.client.get("/api/profiles/student/profile/").data["user"],
                self.student.pk,
            )

    def test_student_cannot_access_recruiter_or_admin_endpoints(self):
        self.assertEqual(self.client.get("/api/profiles/ceo/profile/").status_code, 403)
        self.assertEqual(self.client.get("/api/profiles/admin/users/").status_code, 403)

    def test_recruiter_can_edit_own_company(self):
        ceo = User.objects.create_user(
            username="recruiter", email="recruiter@example.com", role="CEO"
        )
        profile = CEOProfile.objects.create(user=ceo, company_name="Initial")
        self.client.force_authenticate(ceo)
        response = self.client.patch(
            "/api/profiles/ceo/profile/",
            {
                "company_name": "Updated company",
                "company_description": "Hiring students",
                "user": self.other.pk,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        profile.refresh_from_db()
        self.assertEqual(profile.user_id, ceo.pk)
        self.assertEqual(profile.company_name, "Updated company")
        self.assertEqual(
            self.client.get("/api/profiles/student/profile/").status_code, 403
        )

    def test_missing_profile_is_404_and_anonymous_access_is_401(self):
        self.client.force_authenticate(self.other)
        self.assertEqual(
            self.client.get("/api/profiles/student/profile/").status_code, 404
        )
        self.client.force_authenticate(None)
        self.assertEqual(
            self.client.get("/api/profiles/student/profile/").status_code, 401
        )

    def test_admin_can_list_users(self):
        admin = User.objects.create_user(
            username="administrator", email="administrator@example.com", role="ADMIN"
        )
        self.client.force_authenticate(admin)
        response = self.client.get("/api/profiles/admin/users/")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(any(user["id"] == self.student.pk for user in response.data))
