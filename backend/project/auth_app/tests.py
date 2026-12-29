import datetime
import re
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core import mail
from django.core.cache import cache
from django.test import override_settings
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from profiles.models import StudentProfile
from rest_framework import status
from rest_framework.test import APITestCase

User = get_user_model()


class AuthenticationIntegrationTests(APITestCase):
    def setUp(self):
        cache.clear()

    @override_settings(
        CONTACT_WHATSAPP_NUMBER="+212 703923971", CONTACT_EMAIL="contact@example.test"
    )
    def test_contact_info_is_public_and_returns_configured_values(self):
        response = self.client.get("/api/auth/contact-info/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data,
            {
                "whatsapp_number": "+212 703923971",
                "email": "contact@example.test",
            },
        )

    def register(self, **overrides):
        data = {
            "username": "integration_student",
            "email": "student@example.test",
            "password": "Integration-password-782!",
            "role": "STUDENT",
        }
        data.update(overrides)
        return self.client.post("/api/auth/register/", data, format="json")

    def login(
        self, username="integration_student", password="Integration-password-782!"
    ):
        return self.client.post(
            "/api/auth/login/",
            {
                "username": username,
                "password": password,
            },
            format="json",
        )

    def verification_link(self, user):
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)
        return uid, token

    def test_registration_creates_inactive_pending_user_without_tokens(self):
        with patch("auth_app.views.send_verification_email"):
            response = self.register()
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(
            response.data["detail"], "Account created, check your email to verify it."
        )
        user = User.objects.get(username="integration_student")
        self.assertTrue(user.check_password("Integration-password-782!"))
        self.assertFalse(user.is_active)
        self.assertEqual(
            user.email_verification_status, User.EmailVerificationStatus.PENDING
        )
        self.assertTrue(StudentProfile.objects.filter(user=user).exists())
        self.assertEqual(response.data["user"]["username"], "integration_student")
        self.assertEqual(response.data["user"]["email"], "student@example.test")
        self.assertNotIn("access", response.data)
        self.assertNotIn("refresh", response.data)

    def test_verification_email_uses_account_email_as_recipient(self):
        with patch("auth_app.views.send_verification_email"):
            self.register()
        user = User.objects.get(username="integration_student")

        from .emails import send_verification_email

        send_verification_email(user)

        self.assertEqual(mail.outbox[-1].to, [user.email])

    @patch("auth_app.views.send_verification_email")
    def test_recruiter_registration_and_resend_do_not_send_verification_email(
        self, send_verification
    ):
        response = self.register(
            username="pending_recruiter",
            email="recruiter@example.test",
            role="CEO",
            company_name="Example Company",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(username="pending_recruiter")
        self.assertFalse(user.is_active)
        send_verification.assert_not_called()

        duplicate = self.register(
            username="pending_recruiter_again",
            email="recruiter@example.test",
            role="CEO",
            company_name="Example Company",
        )
        self.assertEqual(duplicate.status_code, status.HTTP_201_CREATED)
        resend = self.client.post(
            "/api/auth/resend-verification/", {"email": user.email}, format="json"
        )
        self.assertEqual(resend.status_code, status.HTTP_200_OK)
        send_verification.assert_not_called()

    def test_registration_rolls_back_if_profile_creation_fails(self):
        with patch(
            "auth_app.serializers.StudentProfile.objects.create",
            side_effect=RuntimeError,
        ), self.assertRaises(RuntimeError):
            self.register()
        self.assertFalse(User.objects.filter(username="integration_student").exists())

    def test_login_before_verification_is_forbidden(self):
        with patch("auth_app.views.send_verification_email"):
            self.register()
        response = self.login()
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            response.data["detail"], "Please verify your email first. Check your inbox."
        )

    def test_pending_recruiter_login_reports_request_processing(self):
        response = self.register(
            username="pending_recruiter",
            email="recruiter@example.test",
            password="Recruiter-password-782!",
            role="CEO",
            company_name="Example Company",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        response = self.login(
            username="pending_recruiter", password="Recruiter-password-782!"
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(response.data["detail"], "Your request is under process.")

    def test_wrong_password_stays_generic(self):
        with patch("auth_app.views.send_verification_email"):
            self.register()
        response = self.login(password="Wrong-password-782!")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_unknown_user_stays_generic(self):
        response = self.login(username="nobody", password="whatever")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_verify_valid_link_activates_and_allows_login(self):
        with patch("auth_app.views.send_verification_email"):
            self.register()
        user = User.objects.get(username="integration_student")
        self.assertFalse(user.is_active)
        uid, token = self.verification_link(user)
        response = self.client.post(
            "/api/auth/verify-email/", {"uid": uid, "token": token}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertTrue(user.is_active)
        self.assertEqual(
            user.email_verification_status, User.EmailVerificationStatus.VERIFIED
        )
        self.assertIsNotNone(user.email_verified_at)
        # Login now proceeds (OTP flow) instead of being refused.
        response = self.login()
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data["requires_email_otp"])

    def test_verify_twice_is_idempotent(self):
        with patch("auth_app.views.send_verification_email"):
            self.register()
        user = User.objects.get(username="integration_student")
        uid, token = self.verification_link(user)
        first = self.client.post(
            "/api/auth/verify-email/", {"uid": uid, "token": token}, format="json"
        )
        self.assertEqual(first.status_code, status.HTTP_200_OK)
        second = self.client.post(
            "/api/auth/verify-email/", {"uid": uid, "token": token}, format="json"
        )
        self.assertEqual(second.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertTrue(user.is_active)
        self.assertEqual(
            user.email_verification_status, User.EmailVerificationStatus.VERIFIED
        )

    def test_reject_keeps_account_inactive(self):
        with patch("auth_app.views.send_verification_email"):
            self.register()
        user = User.objects.get(username="integration_student")
        uid, token = self.verification_link(user)
        response = self.client.post(
            "/api/auth/reject-email/", {"uid": uid, "token": token}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data["detail"], "Thanks, this account will not be activated."
        )
        user.refresh_from_db()
        self.assertFalse(user.is_active)
        self.assertEqual(
            user.email_verification_status, User.EmailVerificationStatus.REJECTED
        )
        response = self.login()
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            response.data["detail"],
            "This account was not confirmed and cannot be used.",
        )

    def test_verify_after_reject_fails(self):
        with patch("auth_app.views.send_verification_email"):
            self.register()
        user = User.objects.get(username="integration_student")
        uid, token = self.verification_link(user)
        self.client.post(
            "/api/auth/reject-email/", {"uid": uid, "token": token}, format="json"
        )
        response = self.client.post(
            "/api/auth/verify-email/", {"uid": uid, "token": token}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["detail"], "This account was rejected.")
        user.refresh_from_db()
        self.assertFalse(user.is_active)

    def test_reject_after_verify_keeps_account_active(self):
        with patch("auth_app.views.send_verification_email"):
            self.register()
        user = User.objects.get(username="integration_student")
        uid, token = self.verification_link(user)
        self.client.post(
            "/api/auth/verify-email/", {"uid": uid, "token": token}, format="json"
        )
        response = self.client.post(
            "/api/auth/reject-email/", {"uid": uid, "token": token}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["detail"], "This account is already verified.")
        user.refresh_from_db()
        self.assertTrue(user.is_active)
        self.assertEqual(
            user.email_verification_status, User.EmailVerificationStatus.VERIFIED
        )

    def test_invalid_token_or_uid(self):
        with patch("auth_app.views.send_verification_email"):
            self.register()
        user = User.objects.get(username="integration_student")
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        bad_uid = urlsafe_base64_encode(force_bytes(999999))
        for data in [
            {"uid": "not-a-uid", "token": "not-a-token"},
            {"uid": bad_uid, "token": "not-a-token"},
            {"uid": uid, "token": "invalid-token"},
        ]:
            response = self.client.post("/api/auth/verify-email/", data, format="json")
            self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
            self.assertEqual(response.data["detail"], "Invalid or expired link.")

    def test_expired_token_is_rejected(self):
        with patch("auth_app.views.send_verification_email"):
            self.register()
        user = User.objects.get(username="integration_student")
        uid, token = self.verification_link(user)
        # A fresh token is valid.
        self.assertTrue(default_token_generator.check_token(user, token))
        # A token with a timestamp older than the 24-hour lifetime is expired.
        old_timestamp = datetime.datetime.now() - datetime.timedelta(days=2)
        with patch.object(default_token_generator, "_now", return_value=old_timestamp):
            old_token = default_token_generator.make_token(user)
        self.assertFalse(default_token_generator.check_token(user, old_token))
        response = self.client.post(
            "/api/auth/verify-email/", {"uid": uid, "token": old_token}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["detail"], "Invalid or expired link.")

    def test_resend_verification_sends_only_for_pending(self):
        with patch("auth_app.views.send_verification_email") as send_email:
            self.register()
            send_email.reset_mock()
            user = User.objects.get(username="integration_student")
            username_response = self.client.post(
                "/api/auth/resend-verification/",
                {"identifier": user.username},
                format="json",
            )
            self.assertEqual(username_response.status_code, status.HTTP_200_OK)
            send_email.assert_called_once_with(user)
            self.client.post(
                "/api/auth/resend-verification/", {"email": user.email}, format="json"
            )
            self.assertEqual(send_email.call_count, 2)
            # Verified accounts are not re-sent.
            user.email_verification_status = User.EmailVerificationStatus.VERIFIED
            user.is_active = True
            user.save()
            self.client.post(
                "/api/auth/resend-verification/", {"email": user.email}, format="json"
            )
            self.assertEqual(send_email.call_count, 2)
            # Unknown email: neutral response, no email.
            self.client.post(
                "/api/auth/resend-verification/",
                {"email": "nobody@example.test"},
                format="json",
            )
            self.assertEqual(send_email.call_count, 2)
            for response in (
                self.client.post(
                    "/api/auth/resend-verification/",
                    {"email": user.email},
                    format="json",
                ),
                self.client.post(
                    "/api/auth/resend-verification/",
                    {"email": "nobody@example.test"},
                    format="json",
                ),
            ):
                self.assertEqual(response.status_code, status.HTTP_200_OK)
                self.assertEqual(
                    response.data["detail"],
                    "If this account exists and is not verified, a new email was sent.",
                )

    def test_resend_verification_rate_limit(self):
        with patch("auth_app.views.send_verification_email"):
            self.register()
        email = "student@example.test"
        for _ in range(3):
            response = self.client.post(
                "/api/auth/resend-verification/", {"email": email}, format="json"
            )
            self.assertEqual(response.status_code, status.HTTP_200_OK)
        response = self.client.post(
            "/api/auth/resend-verification/", {"email": email}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        self.assertEqual(
            response.data["detail"],
            "If this account exists and is not verified, a new email was sent.",
        )

    def test_duplicate_email_handling(self):
        with patch("auth_app.views.send_verification_email"):
            self.register()
        # Same email still pending: re-send and return the normal registration message.
        response = self.register(username="integration_student_duplicate")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(
            response.data["detail"], "Account created, check your email to verify it."
        )
        self.assertEqual(
            User.objects.filter(email__iexact="student@example.test").count(), 1
        )
        # Same email verified: normal "already used" error.
        user = User.objects.get(email__iexact="student@example.test")
        user.email_verification_status = User.EmailVerificationStatus.VERIFIED
        user.is_active = True
        user.save()
        response = self.register()
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("email", response.data)
        # Same email rejected: cannot be used.
        user.email_verification_status = User.EmailVerificationStatus.REJECTED
        user.is_active = False
        user.save()
        response = self.register()
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["email"][0], "This email cannot be used.")

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_verified_existing_users_can_log_in(self):
        user = User.objects.create_user(
            username="old_user",
            email="old@example.test",
            password="Old-password-782!",
            is_active=True,
            email_verification_status=User.EmailVerificationStatus.VERIFIED,
        )
        StudentProfile.objects.create(user=user)
        mail.outbox.clear()
        response = self.login(username="old_user", password="Old-password-782!")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data["requires_email_otp"])
        self.assertEqual(mail.outbox[-1].to, [user.email])
        otp_match = re.search(r"login code is (\d{6})", mail.outbox[-1].body)
        self.assertIsNotNone(otp_match)
        verification_response = self.client.post(
            "/api/auth/login/verify-email/",
            {"user_id": response.data["user_id"], "code": otp_match.group(1)},
            format="json",
        )
        self.assertEqual(verification_response.status_code, status.HTTP_200_OK)
        self.assertIn("access", verification_response.data)
