from tempfile import TemporaryDirectory

from adminpanel.models import AdminAuditLog
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings

from .models import Report, ReportStatus, Review
from .test_reports import ReportAPITestCase


class ReportDeliveryTests(ReportAPITestCase):
    def test_review_author_avatar_is_available_but_hidden_for_anonymous_reviews(self):
        with TemporaryDirectory() as media, override_settings(MEDIA_ROOT=media):
            self.review_owner.profile_picture.save(
                "avatar.png",
                SimpleUploadedFile(
                    "avatar.png", b"\x89PNG\r\n\x1a\navatar", content_type="image/png"
                ),
                save=True,
            )
            self.client.force_authenticate(self.reporter)

            listing = self.client.get("/api/profiles/experiences/")
            item = next(row for row in listing.data if row["id"] == self.review.pk)
            self.assertEqual(
                item["author_avatar"],
                f"/api/profiles/experiences/{self.review.pk}/avatar/",
            )
            avatar = self.client.get(item["author_avatar"])
            self.assertEqual(avatar.status_code, 200)
            self.assertEqual(avatar["Content-Type"], "image/png")
            self.assertEqual(
                b"".join(avatar.streaming_content), b"\x89PNG\r\n\x1a\navatar"
            )

            self.review.is_anonymous = True
            self.review.save(update_fields=["is_anonymous"])
            anonymous_item = next(
                row
                for row in self.client.get("/api/profiles/experiences/").data
                if row["id"] == self.review.pk
            )
            self.assertIsNone(anonymous_item["author_avatar"])
            self.assertEqual(
                self.client.get(
                    f"/api/profiles/experiences/{self.review.pk}/avatar/"
                ).status_code,
                404,
            )

    def test_all_queue_and_hide_preserve_content(self):
        report = Report.objects.create(
            reporter=self.reporter,
            reported_user=self.review_owner,
            review=self.review,
            reported_item="STUDENT_REVIEW",
            message="Private content",
        )
        self.client.force_authenticate(self.admin)
        response = self.client.get("/api/reports/all/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data[0]["reporter_name"], self.reporter.username)
        self.assertEqual(
            self.client.patch(f"/api/reports/{report.pk}/hide/").status_code, 200
        )
        report.refresh_from_db()
        self.review.refresh_from_db()
        self.assertEqual(report.status, ReportStatus.RESOLVED)
        self.assertEqual(self.review.moderation_status, "hidden")
        self.assertTrue(Review.objects.filter(pk=self.review.pk).exists())
        self.assertTrue(
            AdminAuditLog.objects.filter(action="hide_reported_content").exists()
        )
        self.client.force_authenticate(self.reporter)
        self.assertNotIn(
            self.review.pk,
            [item["id"] for item in self.client.get("/api/profiles/experiences/").data],
        )
        self.assertEqual(self.client.get("/api/reports/all/").status_code, 403)
        self.assertEqual(
            self.client.patch(f"/api/reports/{report.pk}/hide/").status_code, 403
        )

    def test_audit_is_filtered_to_target_and_records_reason(self):
        self.admin.is_staff = True
        self.admin.save(update_fields=["is_staff"])
        self.client.force_authenticate(self.admin)
        response = self.client.patch(
            f"/api/admin/users/{self.reporter.pk}/update/",
            {"reason": "Verified request", "first_name": "Updated"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        AdminAuditLog.objects.create(
            actor=self.admin,
            action="other",
            target_type="User",
            target_id=str(self.review_owner.pk),
        )
        response = self.client.get(
            "/api/admin/audit-log/", {"target_user": self.reporter.pk}
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(
            response.data["results"][0]["details"]["reason"], "Verified request"
        )

    def test_legacy_reports_are_preserved_once(self):
        from importlib import import_module

        from adminpanel.models import Report as Legacy
        from django.apps import apps
        from django.contrib.contenttypes.models import ContentType
        from django.db import connection

        old = Legacy.objects.create(
            reporter=self.reporter,
            content_type=ContentType.objects.get_for_model(self.review),
            object_id=self.review.pk,
            reason="spam",
            description="Original report",
            status="pending",
        )
        migration = import_module("profiles.migrations.0021_preserve_legacy_reports")
        from types import SimpleNamespace

        editor = SimpleNamespace(connection=connection)
        migration.copy_legacy_reports(apps, editor)
        migration.copy_legacy_reports(apps, editor)
        copied = Report.objects.get(message__startswith=f"[Legacy report #{old.pk}]")
        self.assertEqual(copied.review_id, self.review.pk)
        self.assertEqual(copied.created_at, old.created_at)
        self.assertTrue(Legacy.objects.filter(pk=old.pk).exists())

    def test_review_owner_can_edit_delete_and_others_cannot(self):
        from types import SimpleNamespace
        from unittest.mock import Mock, patch

        embed = Mock(return_value=True)
        self.client.force_authenticate(self.review_owner)
        listing = self.client.get("/api/profiles/experiences/")
        self.assertTrue(
            next(r for r in listing.data if r["id"] == self.review.pk)["is_owner"]
        )
        endpoint = f"/api/profiles/experiences/{self.review.pk}/"
        with patch.dict(
            "sys.modules",
            {
                "ai_engine.tasks_ai.task_review": SimpleNamespace(
                    proccess_and_embed_review=embed
                )
            },
        ):
            response = self.client.patch(
                endpoint,
                {
                    "title": "Updated review",
                    "company": "Updated company",
                    "content": "Updated content",
                    "is_anonymous": True,
                },
                format="json",
            )
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["is_owner"])
        self.assertEqual(response.data["author"], "Anonymous student")
        embed.assert_called_once_with(self.review.pk)
        self.assertEqual(
            self.client.patch(endpoint, {"company": ""}, format="json").status_code, 400
        )
        self.client.force_authenticate(self.reporter)
        self.assertEqual(
            self.client.patch(
                endpoint, {"title": "Not mine"}, format="json"
            ).status_code,
            404,
        )
        self.assertEqual(self.client.delete(endpoint).status_code, 404)
        self.client.force_authenticate(self.review_owner)
        self.assertEqual(self.client.delete(endpoint).status_code, 204)

    def test_recruiter_close_and_admin_deletion_permissions(self):
        endpoint = f"/api/profiles/ceo/offers/{self.offer.pk}/close/"
        self.client.force_authenticate(self.reporter)
        self.assertEqual(self.client.post(endpoint).status_code, 403)
        self.client.force_authenticate(self.ceo)
        self.assertEqual(self.client.post(endpoint).status_code, 200)
        self.offer.refresh_from_db()
        self.assertEqual(self.offer.status, "CANCEL")
        self.assertEqual(self.client.post(endpoint).status_code, 400)
        delete = f"/api/profiles/admin/offers/{self.offer.pk}/delete/"
        self.assertEqual(self.client.delete(delete).status_code, 403)
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.delete(delete).status_code, 204)
        self.assertEqual(
            self.client.delete(
                f"/api/profiles/admin/reviews/{self.review.pk}/delete/"
            ).status_code,
            204,
        )
