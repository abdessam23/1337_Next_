from tempfile import TemporaryDirectory
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework.test import APITestCase

from .models import (
    Application,
    ApplicationNotification,
    ApplicationStatus,
    CEOProfile,
    Offer,
    OfferStatus,
    StudentProfile,
)


class CEODashboardTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.ceo = user_model.objects.create_user(
            username="ceo-one",
            email="ceo-one@example.test",
            password="test-password",
            role=user_model.Role.CEO,
        )
        self.ceo_profile = CEOProfile.objects.create(
            user=self.ceo,
            company_name="Company One",
        )
        self.other_ceo = user_model.objects.create_user(
            username="ceo-two",
            email="ceo-two@example.test",
            password="test-password",
            role=user_model.Role.CEO,
        )
        self.other_ceo_profile = CEOProfile.objects.create(
            user=self.other_ceo,
            company_name="Company Two",
        )
        self.student_user = user_model.objects.create_user(
            username="applicant",
            email="applicant@example.test",
            password="test-password",
            role=user_model.Role.STUDENT,
        )
        self.student = StudentProfile.objects.create(user=self.student_user)
        self.published_offer = Offer.objects.create(
            ceo=self.ceo_profile,
            title="Backend internship",
            description="Build APIs",
            status=OfferStatus.PUBLISHED,
        )
        self.draft_offer = Offer.objects.create(
            ceo=self.ceo_profile,
            title="Draft role",
            description="Still drafting",
            status=OfferStatus.DRAFT,
        )
        self.other_offer = Offer.objects.create(
            ceo=self.other_ceo_profile,
            title="Other company role",
            description="Build something",
            status=OfferStatus.PUBLISHED,
        )

    def test_dashboard_summarizes_only_current_ceos_offers_and_applications(self):
        in_progress = Application.objects.create(
            offer=self.published_offer,
            student=self.student,
        )
        accepted_student = get_user_model().objects.create_user(
            username="accepted-applicant",
            email="accepted@example.test",
            role=get_user_model().Role.STUDENT,
        )
        accepted = Application.objects.create(
            offer=self.published_offer,
            student=StudentProfile.objects.create(user=accepted_student),
            decision=ApplicationStatus.ACCEPTED,
        )
        other_student_user = get_user_model().objects.create_user(
            username="other-applicant",
            email="other-applicant@example.test",
            role=get_user_model().Role.STUDENT,
        )
        Application.objects.create(
            offer=self.other_offer,
            student=StudentProfile.objects.create(user=other_student_user),
        )

        self.client.force_authenticate(self.ceo)
        response = self.client.get("/api/profiles/ceo/dashboard/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["company_name"], "Company One")
        self.assertEqual(
            response.data["stats"],
            {
                "open_offers": 1,
                "total_applications": 2,
                "accepted_candidates": 1,
            },
        )
        self.assertEqual(
            response.data["attention"],
            [
                {
                    "id": self.published_offer.id,
                    "title": self.published_offer.title,
                    "type": "applications",
                    "count": 1,
                },
                {
                    "id": self.draft_offer.id,
                    "title": self.draft_offer.title,
                    "type": "draft",
                    "count": 0,
                },
            ],
        )
        self.assertEqual(in_progress.decision, ApplicationStatus.IN_PROGRESS)
        self.assertEqual(accepted.decision, ApplicationStatus.ACCEPTED)

    def test_ceo_can_create_and_list_only_their_own_offers(self):
        self.client.force_authenticate(self.ceo)

        response = self.client.get("/api/profiles/ceo/offers/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            {offer["id"] for offer in response.data},
            {self.published_offer.id, self.draft_offer.id},
        )

        response = self.client.post(
            "/api/profiles/ceo/offers/",
            {
                "title": "New role",
                "description": "Build services",
                "status": OfferStatus.PUBLISHED,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        created = Offer.objects.get(pk=response.data["id"])
        self.assertEqual(created.ceo, self.ceo_profile)

    def test_updating_offer_description_queues_skill_extraction(self):
        self.client.force_authenticate(self.ceo)

        with (
            patch("profiles.views.trait_offer.delay") as trait_offer,
            self.captureOnCommitCallbacks(execute=True),
        ):
            response = self.client.patch(
                f"/api/profiles/ceo/offers/{self.published_offer.id}/",
                {"description": "Build APIs with Python and Django"},
                format="json",
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data["description"], "Build APIs with Python and Django"
        )
        trait_offer.assert_called_once_with(self.published_offer.id)

    def test_candidate_cv_is_private_and_available_to_its_recruiter(self):
        application = Application.objects.create(
            offer=self.published_offer,
            student=self.student,
        )
        content = b"%PDF-1.4 candidate"
        with TemporaryDirectory() as media, override_settings(MEDIA_ROOT=media):
            self.student.cv_file.save(
                "candidate.pdf",
                SimpleUploadedFile(
                    "candidate.pdf", content, content_type="application/pdf"
                ),
                save=True,
            )
            self.client.force_authenticate(self.ceo)
            details = self.client.get(
                f"/api/profiles/ceo/applications/{application.id}/"
            )
            self.assertEqual(details.status_code, 200)
            self.assertTrue(details.data["student_has_cv"])
            self.assertNotIn("student_cv", details.data)

            response = self.client.get(
                f"/api/profiles/ceo/applications/{application.id}/cv/"
            )
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response["Content-Type"], "application/pdf")
            self.assertEqual(b"".join(response.streaming_content), content)

            self.client.force_authenticate(self.other_ceo)
            self.assertEqual(
                self.client.get(
                    f"/api/profiles/ceo/applications/{application.id}/cv/"
                ).status_code,
                404,
            )
            self.client.force_authenticate(self.student_user)
            self.assertEqual(
                self.client.get(
                    f"/api/profiles/ceo/applications/{application.id}/cv/"
                ).status_code,
                403,
            )

    def test_ceo_only_sees_and_updates_applications_for_their_company(self):
        own_application = Application.objects.create(
            offer=self.published_offer,
            student=self.student,
            decision=ApplicationStatus.IN_PROGRESS,
        )
        other_student_user = get_user_model().objects.create_user(
            username="other-applicant",
            email="other-applicant@example.test",
            role=get_user_model().Role.STUDENT,
        )
        other_application = Application.objects.create(
            offer=self.other_offer,
            student=StudentProfile.objects.create(user=other_student_user),
        )
        self.client.force_authenticate(self.ceo)

        response = self.client.get("/api/profiles/ceo/applications/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [application["id"] for application in response.data],
            [own_application.id],
        )
        self.assertEqual(
            response.data[0]["student_name"],
            self.student_user.username,
        )

        response = self.client.patch(
            f"/api/profiles/ceo/applications/{own_application.id}/",
            {
                "decision": ApplicationStatus.ACCEPTED,
                "internal_reason": "Strong interview",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        own_application.refresh_from_db()
        self.assertEqual(own_application.decision, ApplicationStatus.ACCEPTED)

        notification = ApplicationNotification.objects.get(application=own_application)
        self.assertEqual(notification.student, self.student)
        self.assertEqual(notification.contact_email, self.ceo.email)
        self.assertIn(self.published_offer.title, notification.message)
        self.assertFalse(notification.is_read)

        response = self.client.patch(
            f"/api/profiles/ceo/applications/{own_application.id}/",
            {"decision": ApplicationStatus.ACCEPTED},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(
            ApplicationNotification.objects.filter(application=own_application).count(),
            1,
        )

        response = self.client.patch(
            f"/api/profiles/ceo/applications/{other_application.id}/",
            {"decision": ApplicationStatus.ACCEPTED},
            format="json",
        )
        self.assertEqual(response.status_code, 404)

    def test_student_cannot_access_ceo_dashboard_or_manage_offers(self):
        self.client.force_authenticate(self.student_user)

        self.assertEqual(
            self.client.get("/api/profiles/ceo/dashboard/").status_code,
            403,
        )
        self.assertEqual(
            self.client.get("/api/profiles/ceo/offers/").status_code,
            403,
        )

    def test_ceo_cannot_change_verified_from_company_profile(self):
        self.client.force_authenticate(self.ceo)

        response = self.client.patch(
            "/api/profiles/ceo/profile/",
            {"company_name": "Company One Updated", "verified": True},
            format="json",
        )

        self.assertEqual(response.status_code, 200, response.data)
        self.assertFalse(response.data["verified"])
        self.ceo_profile.refresh_from_db()
        self.assertFalse(self.ceo_profile.verified)
        self.assertEqual(self.ceo_profile.company_name, "Company One Updated")

    def test_acceptance_notification_is_student_scoped_and_can_be_read(self):
        application = Application.objects.create(
            offer=self.published_offer,
            student=self.student,
        )
        notification = ApplicationNotification.objects.create(
            student=self.student,
            application=application,
            message="Congratulations! Your application was accepted.",
            contact_email=self.ceo.email,
        )
        other_student_user = get_user_model().objects.create_user(
            username="other-student",
            email="other-student@example.test",
            role=get_user_model().Role.STUDENT,
        )
        StudentProfile.objects.create(user=other_student_user)

        self.client.force_authenticate(self.student_user)
        response = self.client.get("/api/profiles/student/notifications/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["id"], notification.id)
        self.assertEqual(response.data[0]["contact_email"], self.ceo.email)
        self.assertFalse(response.data[0]["is_read"])

        response = self.client.post(
            f"/api/profiles/student/notifications/{notification.id}/read/"
        )
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["is_read"])
        notification.refresh_from_db()
        self.assertTrue(notification.is_read)

        self.client.force_authenticate(other_student_user)
        response = self.client.get("/api/profiles/student/notifications/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, [])
        self.assertEqual(
            self.client.post(
                f"/api/profiles/student/notifications/{notification.id}/read/"
            ).status_code,
            404,
        )

    def test_accepting_rejected_application_does_not_create_notification(self):
        application = Application.objects.create(
            offer=self.published_offer,
            student=self.student,
            decision=ApplicationStatus.REJECTED,
        )
        self.client.force_authenticate(self.ceo)

        response = self.client.patch(
            f"/api/profiles/ceo/applications/{application.id}/",
            {"decision": ApplicationStatus.ACCEPTED},
            format="json",
        )

        self.assertEqual(response.status_code, 200, response.data)
        self.assertFalse(
            ApplicationNotification.objects.filter(application=application).exists()
        )
