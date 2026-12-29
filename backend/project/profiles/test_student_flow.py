import io
import tempfile
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from PIL import Image
from rest_framework.test import APITransactionTestCase

from .models import (
    Application,
    CEOProfile,
    Offer,
    OfferInteraction,
    Skill,
    StudentProfile,
)


class StudentFlowTests(APITransactionTestCase):
    def setUp(self):
        media = tempfile.TemporaryDirectory()
        self.addCleanup(media.cleanup)
        override = override_settings(MEDIA_ROOT=media.name)
        override.enable()
        self.addCleanup(override.disable)
        User = get_user_model()
        self.user = User.objects.create_user(
            username="student", email="student@example.test", role="STUDENT"
        )
        self.other = User.objects.create_user(
            username="other", email="other@example.test", role="STUDENT"
        )
        self.ceo = User.objects.create_user(
            username="ceo", email="ceo@example.test", role="CEO"
        )
        self.student = StudentProfile.objects.create(user=self.user)
        self.other_student = StudentProfile.objects.create(user=self.other)
        company = CEOProfile.objects.create(
            user=self.ceo, company_name="Test company", verified=True
        )
        self.offer = Offer.objects.create(
            ceo=company,
            title="Backend intern",
            description="Python Django",
            status="PUBLISHED",
        )
        self.student.cv_file.save("cv.pdf", self.pdf(), save=True)
        self.client.force_authenticate(self.user)

    def pdf(self):
        return SimpleUploadedFile(
            "cv.pdf", b"%PDF-1.4 student test", content_type="application/pdf"
        )

    def apply(self, **extra):
        return self.client.post(
            "/api/profiles/student/applications/",
            {"offer": self.offer.id, **extra},
            format="json",
        )

    def test_submission_is_persisted_and_ownership_and_decision_cannot_be_spoofed(self):
        response = self.apply(
            student=self.other_student.id,
            decision="ACCEPTED",
            internal_reason="private",
            introduction="Interested in Python.",
        )
        self.assertEqual(response.status_code, 201, response.data)
        application = Application.objects.get(pk=response.data["id"])
        self.assertEqual(application.student, self.student)
        self.assertEqual(application.decision, "IN_PROGRESS")
        self.assertEqual(application.internal_reason, "")
        self.assertEqual(response.data["company_name"], "Test company")
        self.assertNotIn("internal_reason", response.data)
        self.assertTrue(
            OfferInteraction.objects.filter(
                student=self.student,
                offer=self.offer,
                action=OfferInteraction.Action.APPLY,
            ).exists()
        )

    def test_duplicate_retry_returns_existing_application_without_creating_a_second(
        self,
    ):
        first = self.apply()
        second = self.apply()
        self.assertEqual(second.status_code, 409)
        self.assertEqual(second.data["code"], "already_applied")
        self.assertEqual(second.data["application"]["id"], first.data["id"])
        self.assertEqual(Application.objects.count(), 1)
        self.assertEqual(
            OfferInteraction.objects.filter(
                action=OfferInteraction.Action.APPLY
            ).count(),
            1,
        )

    def test_list_only_returns_own_applications_and_hides_internal_notes(self):
        own = Application.objects.create(
            student=self.student, offer=self.offer, internal_reason="Recruiter only"
        )
        Application.objects.create(student=self.other_student, offer=self.offer)
        response = self.client.get("/api/profiles/student/applications/")
        self.assertEqual([item["id"] for item in response.data], [own.id])
        self.assertNotIn("internal_reason", response.data[0])

    def test_closed_hidden_and_expired_offers_are_rejected(self):
        for changes in (
            {"status": "DRAFT"},
            {"status": "CANCEL"},
            {"moderation_status": "hidden"},
            {"deadline": timezone.localdate() - timedelta(days=1)},
        ):
            with self.subTest(changes=changes):
                Offer.objects.filter(pk=self.offer.id).update(
                    status="PUBLISHED", moderation_status="visible", deadline=None
                )
                Offer.objects.filter(pk=self.offer.id).update(**changes)
                response = self.apply()
                self.assertEqual(response.status_code, 400)
                self.assertEqual(response.data["code"], "offer_unavailable")
        self.assertEqual(Application.objects.count(), 0)

    def test_deadline_today_is_still_open(self):
        self.offer.deadline = timezone.localdate()
        self.offer.save()
        self.assertEqual(self.apply().status_code, 201)

    def test_missing_cv_and_missing_storage_file_are_rejected(self):
        self.student.cv_file.storage.delete(self.student.cv_file.name)
        self.assertEqual(self.apply().data["code"], "cv_required")
        self.student.cv_file = ""
        self.student.save()
        self.assertEqual(self.apply().data["code"], "cv_required")

    def test_invalid_offer_and_oversized_introduction(self):
        self.assertEqual(
            self.client.post(
                "/api/profiles/student/applications/", {"offer": "invalid"}
            ).status_code,
            400,
        )
        self.assertEqual(
            self.client.post(
                "/api/profiles/student/applications/", {"offer": 999999}
            ).status_code,
            404,
        )
        self.assertEqual(self.apply(introduction="x" * 2001).status_code, 400)

    def test_student_permissions(self):
        for actor in (None, self.ceo):
            self.client.force_authenticate(actor)
            for url in (
                "/api/profiles/student/applications/",
                "/api/profiles/student/cv/",
            ):
                self.assertIn(self.client.get(url).status_code, (401, 403))
            self.assertIn(self.apply().status_code, (401, 403))
            self.assertIn(
                self.client.post(
                    "/api/ai/upload-cv/", {"cv_file": self.pdf()}
                ).status_code,
                (401, 403),
            )

    def test_cv_download_uses_authenticated_student_and_handles_missing_files(self):
        response = self.client.get("/api/profiles/student/cv/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Cache-Control"], "private, no-store")
        self.assertEqual(b"".join(response.streaming_content), b"%PDF-1.4 student test")
        response.close()
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get("/api/profiles/student/cv/").status_code, 404)
        self.client.force_authenticate(self.user)
        self.student.cv_file.storage.delete(self.student.cv_file.name)
        self.assertEqual(self.client.get("/api/profiles/student/cv/").status_code, 404)

    def test_upload_validates_pdf_and_survives_worker_unavailability(self):
        invalid = SimpleUploadedFile(
            "fake.pdf", b"not a PDF", content_type="application/pdf"
        )
        self.assertEqual(
            self.client.post("/api/ai/upload-cv/", {"cv_file": invalid}).status_code,
            400,
        )
        old = self.student.cv_file.name
        with patch(
            "ai_engine.views.trait_cv.delay",
            side_effect=RuntimeError("Queue unavailable"),
        ):
            response = self.client.post("/api/ai/upload-cv/", {"cv_file": self.pdf()})
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data["processing_queued"])
        self.student.refresh_from_db()
        self.assertTrue(self.student.cv_file)
        self.assertFalse(self.student.cv_file.storage.exists(old))

    def test_remove_cv_clears_embedding_without_deleting_shared_skills(self):
        skill = Skill.objects.create(name="Python", extractedByAI=True)
        self.student.skills.add(skill)
        self.other_student.skills.add(skill)
        self.student.cv_embedding = [1, 0]
        self.student.save()
        name, storage = self.student.cv_file.name, self.student.cv_file.storage
        self.assertEqual(
            self.client.delete("/api/profiles/student/cv/").status_code, 204
        )
        self.student.refresh_from_db()
        self.assertFalse(self.student.cv_file)
        self.assertIsNone(self.student.cv_embedding)
        self.assertFalse(storage.exists(name))
        self.assertTrue(self.other_student.skills.filter(pk=skill.id).exists())
        self.assertEqual(self.student.skills.count(), 0)

    def test_profile_exposes_readonly_skills(self):
        skill = Skill.objects.create(name="Django", extractedByAI=True)
        self.student.skills.add(skill)
        response = self.client.patch(
            "/api/profiles/student/profile/",
            {"skills": ["fake"], "cv_embedding": [999]},
            format="json",
        )
        self.assertEqual(response.data["skills"], ["Django"])
        self.assertIsNone(response.data["cv_embedding"])

    def processing_cv(self):
        import pymupdf

        document = pymupdf.open()
        page = document.new_page()
        page.insert_text((72, 72), "Python Django Docker Linux")
        content = document.tobytes()
        document.close()
        self.student.cv_file.save(
            "skills.pdf",
            SimpleUploadedFile("skills.pdf", content, content_type="application/pdf"),
        )

    def test_cv_processing_preserves_other_students_shared_skills(self):
        from ai_engine.tasks_ai.task_cv import parse_and_embed_cv

        self.processing_cv()
        skill = Skill.objects.create(name="legacy_shared_skill", extractedByAI=True)
        self.student.skills.add(skill)
        self.other_student.skills.add(skill)
        with patch(
            "ai_engine.tasks_ai.task_cv.embed_text_data", return_value=[1.0, 0.0]
        ):
            self.assertTrue(parse_and_embed_cv(self.student.id))
        self.assertTrue(self.other_student.skills.filter(pk=skill.id).exists())
        self.assertFalse(self.student.skills.filter(pk=skill.id).exists())

    def test_old_cv_job_cannot_restore_results_after_file_was_removed(self):
        from ai_engine.tasks_ai.task_cv import parse_and_embed_cv

        self.processing_cv()

        def remove_while_embedding(_text):
            StudentProfile.objects.filter(pk=self.student.id).update(
                cv_file="", cv_embedding=None
            )
            return [1.0, 0.0]

        with patch(
            "ai_engine.tasks_ai.task_cv.embed_text_data",
            side_effect=remove_while_embedding,
        ):
            self.assertFalse(parse_and_embed_cv(self.student.id))
        self.student.refresh_from_db()
        self.assertIsNone(self.student.cv_embedding)
        self.assertEqual(self.student.skills.count(), 0)

    def test_avatar_upload_replacement_and_private_download(self):
        def photo(name, color):
            image = io.BytesIO()
            Image.new("RGB", (2, 2), color).save(image, format="PNG")
            return SimpleUploadedFile(name, image.getvalue(), content_type="image/png")

        first = self.client.patch(
            "/api/auth/avatar/",
            {"profile_picture": photo("first.png", "red")},
            format="multipart",
        )
        self.assertEqual(first.status_code, 200, first.data)
        self.user.refresh_from_db()
        old, storage = self.user.profile_picture.name, self.user.profile_picture.storage
        second = self.client.patch(
            "/api/auth/avatar/",
            {"profile_picture": photo("second.png", "blue")},
            format="multipart",
        )
        self.assertEqual(second.status_code, 200)
        self.assertIn("second", second.data["profile_picture"])
        self.assertFalse(storage.exists(old))
        response = self.client.get("/api/auth/avatar/")
        self.assertEqual(response.status_code, 200)
        response.close()
