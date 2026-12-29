from unittest.mock import patch

from auth_app.serializers import RegisterSerializer
from django.contrib.auth import get_user_model
from profiles.models import CEOProfile
from rest_framework.test import APITestCase

User = get_user_model()


class RecruiterCreationTests(APITestCase):
    def test_cancel_pending_recruiter_deletes_user_and_profile(self):
        admin = User.objects.create_superuser(
            username="cancel_admin",
            email="cancel_admin@example.com",
            password="Admin-password-782!",
        )
        recruiter = User.objects.create_user(
            username="cancel_ceo",
            email="cancel_ceo@example.com",
            password="Recruiter-password-782!",
            role=User.Role.CEO,
            is_active=False,
        )
        CEOProfile.objects.create(user=recruiter, company_name="Example Company")
        recruiter_id = recruiter.id
        self.client.force_authenticate(admin)

        response = self.client.delete(f"/api/admin/recruiters/{recruiter_id}/cancel/")

        self.assertEqual(response.status_code, 204)
        self.assertFalse(User.objects.filter(pk=recruiter_id).exists())
        self.assertFalse(CEOProfile.objects.filter(user_id=recruiter_id).exists())

    @patch("auth_app.emails.send_recruiter_credentials")
    def test_admin_created_ceo_is_approved_and_verified(self, send_credentials):
        admin = User.objects.create_superuser(
            username="admin", email="admin@example.com", password="Admin-password-782!"
        )
        self.client.force_authenticate(admin)

        response = self.client.post(
            "/api/admin/recruiters/",
            {
                "username": "new_ceo",
                "email": "ceo@example.com",
                "company_name": "Example Company",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        user = User.objects.get(username="new_ceo")
        self.assertEqual(user.role, User.Role.CEO)
        self.assertTrue(user.is_active)
        self.assertEqual(
            user.email_verification_status, User.EmailVerificationStatus.VERIFIED
        )
        self.assertTrue(user.ceoprofile.verified)
        for field in ("is_active", "email_verification_status", "verified"):
            self.assertTrue(response.data["user"][field])
        send_credentials.assert_called_once()
        self.assertTrue(user.check_password(send_credentials.call_args.args[1]))

    def test_self_registered_ceo_still_requires_approval(self):
        serializer = RegisterSerializer(
            data={
                "username": "self_registered_ceo",
                "email": "self_registered@example.com",
                "password": "Recruiter-password-782!",
                "role": "CEO",
                "company_name": "Example Company",
            }
        )
        self.assertTrue(serializer.is_valid(), serializer.errors)
        user = serializer.save()
        user.refresh_from_db()

        self.assertFalse(user.is_active)
        self.assertEqual(
            user.email_verification_status, User.EmailVerificationStatus.PENDING
        )
        self.assertFalse(user.ceoprofile.verified)

    def test_self_registered_ceo_receives_email_when_admin_approves(self):
        with (
            patch("auth_app.views.send_verification_email") as verification_email,
            patch("django.core.mail.send_mail") as approval_email,
        ):
            response = self.client.post(
                "/api/auth/register/",
                {
                    "username": "approval_ceo",
                    "email": "approval_ceo@example.com",
                    "password": "Recruiter-password-782!",
                    "role": "CEO",
                    "company_name": "Example Company",
                },
                format="json",
            )
            self.assertEqual(response.status_code, 201)
            verification_email.assert_not_called()

            user = User.objects.get(username="approval_ceo")
            admin = User.objects.create_superuser(
                username="approval_admin",
                email="approval_admin@example.com",
                password="Admin-password-782!",
            )
            self.client.force_authenticate(admin)
            approved = self.client.post(f"/api/admin/recruiters/{user.id}/approve/")

        self.assertEqual(approved.status_code, 200)
        self.assertTrue(approved.data["email_sent"])
        approval_email.assert_called_once()
        self.assertEqual(
            approval_email.call_args.kwargs["recipient_list"], [user.email]
        )
