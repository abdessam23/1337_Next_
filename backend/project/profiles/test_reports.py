from datetime import timedelta

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APITestCase

from .models import (
    CEOProfile,
    Offer,
    Report,
    ReportedItem,
    ReportStatus,
    Review,
    StudentProfile,
)

User = get_user_model()

CREATE_REPORT_URL = "/api/reports/"
PENDING_REPORTS_URL = "/api/reports/pending/"
RESOLVED_REPORTS_URL = "/api/reports/resolved/"


class ReportAPITestCase(APITestCase):
    def setUp(self):
        self.reporter = User.objects.create_user(
            username="reporter",
            email="reporter@example.test",
            password="test-password",
            role=User.Role.STUDENT,
        )
        self.review_owner = User.objects.create_user(
            username="review-owner",
            email="review-owner@example.test",
            password="test-password",
            role=User.Role.STUDENT,
        )
        self.ceo = User.objects.create_user(
            username="ceo",
            email="ceo@example.test",
            password="test-password",
            role=User.Role.CEO,
        )
        self.admin = User.objects.create_user(
            username="admin",
            email="admin@example.test",
            password="test-password",
            role=User.Role.ADMIN,
        )

        self.review_owner_profile = StudentProfile.objects.create(
            user=self.review_owner
        )
        self.ceo_profile = CEOProfile.objects.create(
            user=self.ceo,
            company_name="Report Test Company",
        )
        self.review = Review.objects.create(
            student=self.review_owner_profile,
            title="Reported experience",
            content="Review content",
            company="Report Test Company",
        )
        self.offer = Offer.objects.create(
            ceo=self.ceo_profile,
            title="Reported internship",
            description="Offer description",
        )

    def authenticate_as(self, user):
        self.client.force_authenticate(user=user)

    def create_report(
        self,
        reported_item=ReportedItem.WEBSITE_ISSUE,
        status=ReportStatus.PENDING,
        review=None,
        offer=None,
        created_at=None,
    ):
        report = Report.objects.create(
            reporter=self.reporter,
            reported_item=reported_item,
            status=status,
            review=review,
            offer=offer,
            message="Please review this report.",
        )
        if created_at is not None:
            Report.objects.filter(pk=report.pk).update(created_at=created_at)
            report.refresh_from_db()
        return report

    def assert_unauthenticated(self, response):
        self.assertIn(response.status_code, (401, 403))

    def report_action_url(self, report, action):
        return f"/api/reports/{report.pk}/{action}/"


class CreateReportTests(ReportAPITestCase):
    def setUp(self):
        super().setUp()
        self.authenticate_as(self.reporter)

    def post_report(self, **data):
        return self.client.post(
            CREATE_REPORT_URL,
            data,
            format="json",
        )

    def test_authenticated_user_can_create_website_issue_report(self):
        response = self.post_report(
            reported_item=ReportedItem.WEBSITE_ISSUE,
            message="A website issue",
        )

        self.assertEqual(response.status_code, 201)
        report = Report.objects.get(pk=response.data["id"])
        self.assertEqual(report.reporter, self.reporter)
        self.assertIsNone(report.reported_user)
        self.assertIsNone(report.review)
        self.assertIsNone(report.offer)
        self.assertEqual(report.status, ReportStatus.PENDING)

    def test_authenticated_user_can_create_other_content_report(self):
        response = self.post_report(
            reported_item=ReportedItem.OTHER_CONTENT,
            message="Other content",
        )

        self.assertEqual(response.status_code, 201)
        report = Report.objects.get(pk=response.data["id"])
        self.assertEqual(report.reporter, self.reporter)
        self.assertIsNone(report.reported_user)
        self.assertIsNone(report.review)
        self.assertIsNone(report.offer)

    def test_reporting_review_associates_review_and_its_owner(self):
        response = self.post_report(
            reported_item=ReportedItem.STUDENT_REVIEW,
            review=self.review.pk,
            message="A reported review",
        )

        self.assertEqual(response.status_code, 201)
        report = Report.objects.get(pk=response.data["id"])
        self.assertEqual(report.review, self.review)
        self.assertIsNone(report.offer)
        self.assertEqual(report.reported_user, self.review_owner)
        self.assertEqual(report.reporter, self.reporter)

    def test_reporting_offer_associates_offer_and_its_owner(self):
        response = self.post_report(
            reported_item=ReportedItem.INTERNSHIP_OFFER,
            offer=self.offer.pk,
            message="A reported offer",
        )

        self.assertEqual(response.status_code, 201)
        report = Report.objects.get(pk=response.data["id"])
        self.assertEqual(report.offer, self.offer)
        self.assertIsNone(report.review)
        self.assertEqual(report.reported_user, self.ceo)
        self.assertEqual(report.reporter, self.reporter)

    def test_unauthenticated_user_cannot_create_report(self):
        self.client.force_authenticate(user=None)

        response = self.post_report(
            reported_item=ReportedItem.WEBSITE_ISSUE,
            message="Anonymous report",
        )

        self.assert_unauthenticated(response)

    def test_invalid_data_returns_bad_request(self):
        response = self.post_report(
            reported_item="NOT_A_REPORT_TYPE",
            message="Invalid report type",
        )

        self.assertEqual(response.status_code, 400)

    def test_review_report_requires_review_id(self):
        response = self.post_report(
            reported_item=ReportedItem.STUDENT_REVIEW,
            message="Review without an ID",
        )

        self.assertEqual(response.status_code, 400)

    def test_offer_report_requires_offer_id(self):
        response = self.post_report(
            reported_item=ReportedItem.INTERNSHIP_OFFER,
            message="Offer without an ID",
        )

        self.assertEqual(response.status_code, 400)

    def test_review_report_cannot_contain_offer(self):
        response = self.post_report(
            reported_item=ReportedItem.STUDENT_REVIEW,
            review=self.review.pk,
            offer=self.offer.pk,
            message="Review report with an offer",
        )

        self.assertEqual(response.status_code, 400)

    def test_offer_report_cannot_contain_review(self):
        response = self.post_report(
            reported_item=ReportedItem.INTERNSHIP_OFFER,
            offer=self.offer.pk,
            review=self.review.pk,
            message="Offer report with a review",
        )

        self.assertEqual(response.status_code, 400)

    def test_website_issue_report_cannot_be_linked_to_post(self):
        response = self.post_report(
            reported_item=ReportedItem.WEBSITE_ISSUE,
            review=self.review.pk,
            message="Website report linked to a review",
        )

        self.assertEqual(response.status_code, 400)

    def test_other_content_report_cannot_be_linked_to_post(self):
        response = self.post_report(
            reported_item=ReportedItem.OTHER_CONTENT,
            offer=self.offer.pk,
            message="Other report linked to an offer",
        )

        self.assertEqual(response.status_code, 400)

    def test_client_cannot_override_reporter_owner_or_status(self):
        response = self.post_report(
            reported_item=ReportedItem.STUDENT_REVIEW,
            review=self.review.pk,
            message="Attempt to override read-only fields",
            reporter=self.review_owner.pk,
            reported_user=self.ceo.pk,
            status=ReportStatus.DISMISSED,
        )

        self.assertEqual(response.status_code, 201)
        report = Report.objects.get(pk=response.data["id"])
        self.assertEqual(report.reporter, self.reporter)
        self.assertEqual(report.reported_user, self.review_owner)
        self.assertEqual(report.status, ReportStatus.PENDING)


class PendingReportListTests(ReportAPITestCase):
    def setUp(self):
        super().setUp()
        self.authenticate_as(self.admin)

    def test_admin_receives_pending_reports_only(self):
        pending = self.create_report()
        self.create_report(status=ReportStatus.RESOLVED)
        self.create_report(status=ReportStatus.DISMISSED)

        response = self.client.get(PENDING_REPORTS_URL)

        self.assertEqual(response.status_code, 200)
        self.assertEqual([item["id"] for item in response.data], [pending.pk])

    def test_admin_report_list_includes_reported_content_and_author(self):
        review_report = self.create_report(
            reported_item=ReportedItem.STUDENT_REVIEW,
            review=self.review,
        )
        offer_report = self.create_report(
            reported_item=ReportedItem.INTERNSHIP_OFFER,
            offer=self.offer,
        )

        response = self.client.get("/api/reports/all/")

        self.assertEqual(response.status_code, 200)
        content_by_id = {item["id"]: item["reported_content"] for item in response.data}
        self.assertEqual(
            content_by_id[review_report.pk],
            {
                "title": "Reported experience",
                "company": "Report Test Company",
                "text": "Review content",
                "author": "review-owner",
            },
        )
        self.assertEqual(
            content_by_id[offer_report.pk],
            {
                "title": "Reported internship",
                "location": "Not Specified",
                "text": "Offer description",
                "author": "ceo",
            },
        )

    def test_pending_reports_are_ordered_newest_first(self):
        older = self.create_report(created_at=timezone.now() - timedelta(days=2))
        newer = self.create_report(created_at=timezone.now() - timedelta(days=1))

        response = self.client.get(PENDING_REPORTS_URL)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [item["id"] for item in response.data],
            [newer.pk, older.pk],
        )

    def test_student_cannot_list_pending_reports(self):
        self.authenticate_as(self.reporter)

        self.assertEqual(self.client.get(PENDING_REPORTS_URL).status_code, 403)

    def test_ceo_cannot_list_pending_reports(self):
        self.authenticate_as(self.ceo)

        self.assertEqual(self.client.get(PENDING_REPORTS_URL).status_code, 403)

    def test_unauthenticated_user_cannot_list_pending_reports(self):
        self.client.force_authenticate(user=None)

        self.assert_unauthenticated(self.client.get(PENDING_REPORTS_URL))


class ResolvedReportListTests(ReportAPITestCase):
    def setUp(self):
        super().setUp()
        self.authenticate_as(self.admin)

    def test_admin_receives_resolved_reports_only(self):
        resolved = self.create_report(status=ReportStatus.RESOLVED)
        self.create_report(status=ReportStatus.PENDING)
        self.create_report(status=ReportStatus.DISMISSED)

        response = self.client.get(RESOLVED_REPORTS_URL)

        self.assertEqual(response.status_code, 200)
        self.assertEqual([item["id"] for item in response.data], [resolved.pk])

    def test_resolved_reports_are_ordered_newest_first(self):
        older = self.create_report(
            status=ReportStatus.RESOLVED,
            created_at=timezone.now() - timedelta(days=2),
        )
        newer = self.create_report(
            status=ReportStatus.RESOLVED,
            created_at=timezone.now() - timedelta(days=1),
        )

        response = self.client.get(RESOLVED_REPORTS_URL)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [item["id"] for item in response.data],
            [newer.pk, older.pk],
        )

    def test_student_cannot_list_resolved_reports(self):
        self.authenticate_as(self.reporter)

        self.assertEqual(self.client.get(RESOLVED_REPORTS_URL).status_code, 403)

    def test_ceo_cannot_list_resolved_reports(self):
        self.authenticate_as(self.ceo)

        self.assertEqual(self.client.get(RESOLVED_REPORTS_URL).status_code, 403)

    def test_unauthenticated_user_cannot_list_resolved_reports(self):
        self.client.force_authenticate(user=None)

        self.assert_unauthenticated(self.client.get(RESOLVED_REPORTS_URL))


class ResolveReportTests(ReportAPITestCase):
    def setUp(self):
        super().setUp()
        self.authenticate_as(self.admin)

    def test_admin_resolves_pending_report(self):
        report = self.create_report()

        response = self.client.patch(self.report_action_url(report, "resolve"))

        self.assertEqual(response.status_code, 200)
        report.refresh_from_db()
        self.assertEqual(report.status, ReportStatus.RESOLVED)

    def test_student_cannot_resolve_report(self):
        report = self.create_report()
        self.authenticate_as(self.reporter)

        self.assertEqual(
            self.client.patch(self.report_action_url(report, "resolve")).status_code,
            403,
        )

    def test_ceo_cannot_resolve_report(self):
        report = self.create_report()
        self.authenticate_as(self.ceo)

        self.assertEqual(
            self.client.patch(self.report_action_url(report, "resolve")).status_code,
            403,
        )

    def test_unauthenticated_user_cannot_resolve_report(self):
        report = self.create_report()
        self.client.force_authenticate(user=None)

        self.assert_unauthenticated(
            self.client.patch(self.report_action_url(report, "resolve"))
        )

    def test_resolving_nonexistent_report_returns_not_found(self):
        response = self.client.patch("/api/reports/999999/resolve/")

        self.assertEqual(response.status_code, 404)

    def test_resolving_non_pending_report_returns_not_found(self):
        for status_value in (ReportStatus.RESOLVED, ReportStatus.DISMISSED):
            with self.subTest(status=status_value):
                report = self.create_report(status=status_value)

                response = self.client.patch(self.report_action_url(report, "resolve"))

                self.assertEqual(response.status_code, 404)


class DismissReportTests(ReportAPITestCase):
    def setUp(self):
        super().setUp()
        self.authenticate_as(self.admin)

    def test_admin_dismisses_pending_report(self):
        report = self.create_report()

        response = self.client.patch(self.report_action_url(report, "dismiss"))

        self.assertEqual(response.status_code, 200)
        report.refresh_from_db()
        self.assertEqual(report.status, ReportStatus.DISMISSED)

    def test_dismissed_report_is_absent_from_pending_and_resolved_lists(self):
        report = self.create_report()

        response = self.client.patch(self.report_action_url(report, "dismiss"))

        self.assertEqual(response.status_code, 200)
        pending = self.client.get(PENDING_REPORTS_URL)
        resolved = self.client.get(RESOLVED_REPORTS_URL)
        self.assertEqual(pending.status_code, 200)
        self.assertEqual(resolved.status_code, 200)
        self.assertNotIn(report.pk, [item["id"] for item in pending.data])
        self.assertNotIn(report.pk, [item["id"] for item in resolved.data])

    def test_student_cannot_dismiss_report(self):
        report = self.create_report()
        self.authenticate_as(self.reporter)

        self.assertEqual(
            self.client.patch(self.report_action_url(report, "dismiss")).status_code,
            403,
        )

    def test_ceo_cannot_dismiss_report(self):
        report = self.create_report()
        self.authenticate_as(self.ceo)

        self.assertEqual(
            self.client.patch(self.report_action_url(report, "dismiss")).status_code,
            403,
        )

    def test_unauthenticated_user_cannot_dismiss_report(self):
        report = self.create_report()
        self.client.force_authenticate(user=None)

        self.assert_unauthenticated(
            self.client.patch(self.report_action_url(report, "dismiss"))
        )

    def test_dismissing_nonexistent_report_returns_not_found(self):
        response = self.client.patch("/api/reports/999999/dismiss/")

        self.assertEqual(response.status_code, 404)

    def test_dismissing_non_pending_report_returns_not_found(self):
        for status_value in (ReportStatus.RESOLVED, ReportStatus.DISMISSED):
            with self.subTest(status=status_value):
                report = self.create_report(status=status_value)

                response = self.client.patch(self.report_action_url(report, "dismiss"))

                self.assertEqual(response.status_code, 404)


class DeleteReportedPostTests(ReportAPITestCase):
    def setUp(self):
        super().setUp()
        self.authenticate_as(self.admin)

    def test_admin_deletes_reported_review_and_resolves_report(self):
        report = self.create_report(
            reported_item=ReportedItem.STUDENT_REVIEW,
            review=self.review,
        )

        response = self.client.delete(self.report_action_url(report, "delete-post"))

        self.assertEqual(response.status_code, 200)
        self.assertFalse(Review.objects.filter(pk=self.review.pk).exists())
        report.refresh_from_db()
        self.assertEqual(report.status, ReportStatus.RESOLVED)
        self.assertIsNone(report.review)
        self.assertTrue(Report.objects.filter(pk=report.pk).exists())

    def test_admin_deletes_reported_offer_and_resolves_report(self):
        report = self.create_report(
            reported_item=ReportedItem.INTERNSHIP_OFFER,
            offer=self.offer,
        )

        response = self.client.delete(self.report_action_url(report, "delete-post"))

        self.assertEqual(response.status_code, 200)
        self.assertFalse(Offer.objects.filter(pk=self.offer.pk).exists())
        report.refresh_from_db()
        self.assertEqual(report.status, ReportStatus.RESOLVED)
        self.assertIsNone(report.offer)
        self.assertTrue(Report.objects.filter(pk=report.pk).exists())

    def test_website_issue_report_cannot_delete_a_post(self):
        report = self.create_report(
            reported_item=ReportedItem.WEBSITE_ISSUE,
        )

        response = self.client.delete(self.report_action_url(report, "delete-post"))

        self.assertEqual(response.status_code, 400)

    def test_other_content_report_cannot_delete_a_post(self):
        report = self.create_report(
            reported_item=ReportedItem.OTHER_CONTENT,
        )

        response = self.client.delete(self.report_action_url(report, "delete-post"))

        self.assertEqual(response.status_code, 400)

    def test_report_with_deleted_review_returns_not_found(self):
        report = self.create_report(
            reported_item=ReportedItem.STUDENT_REVIEW,
            review=self.review,
        )
        self.review.delete()

        response = self.client.delete(self.report_action_url(report, "delete-post"))

        self.assertEqual(response.status_code, 404)

    def test_report_with_deleted_offer_returns_not_found(self):
        report = self.create_report(
            reported_item=ReportedItem.INTERNSHIP_OFFER,
            offer=self.offer,
        )
        self.offer.delete()

        response = self.client.delete(self.report_action_url(report, "delete-post"))

        self.assertEqual(response.status_code, 404)

    def test_student_cannot_delete_reported_post(self):
        report = self.create_report(
            reported_item=ReportedItem.STUDENT_REVIEW,
            review=self.review,
        )
        self.authenticate_as(self.reporter)

        self.assertEqual(
            self.client.delete(
                self.report_action_url(report, "delete-post")
            ).status_code,
            403,
        )

    def test_ceo_cannot_delete_reported_post(self):
        report = self.create_report(
            reported_item=ReportedItem.INTERNSHIP_OFFER,
            offer=self.offer,
        )
        self.authenticate_as(self.ceo)

        self.assertEqual(
            self.client.delete(
                self.report_action_url(report, "delete-post")
            ).status_code,
            403,
        )

    def test_unauthenticated_user_cannot_delete_reported_post(self):
        report = self.create_report(
            reported_item=ReportedItem.STUDENT_REVIEW,
            review=self.review,
        )
        self.client.force_authenticate(user=None)

        self.assert_unauthenticated(
            self.client.delete(self.report_action_url(report, "delete-post"))
        )

    def test_deleting_nonexistent_report_returns_not_found(self):
        response = self.client.delete("/api/reports/999999/delete-post/")

        self.assertEqual(response.status_code, 404)

    def test_non_pending_report_cannot_delete_a_post(self):
        for status_value in (ReportStatus.RESOLVED, ReportStatus.DISMISSED):
            with self.subTest(status=status_value):
                report = self.create_report(
                    reported_item=ReportedItem.STUDENT_REVIEW,
                    status=status_value,
                    review=self.review,
                )

                response = self.client.delete(
                    self.report_action_url(report, "delete-post")
                )

                self.assertEqual(response.status_code, 404)


class DeleteReportTests(ReportAPITestCase):
    def setUp(self):
        super().setUp()
        self.authenticate_as(self.admin)

    def test_admin_deletes_only_the_report(self):
        report = self.create_report(
            reported_item=ReportedItem.STUDENT_REVIEW,
            review=self.review,
        )

        response = self.client.delete(self.report_action_url(report, "delete"))

        self.assertEqual(response.status_code, 204)
        self.assertFalse(Report.objects.filter(pk=report.pk).exists())
        self.assertTrue(Review.objects.filter(pk=self.review.pk).exists())

    def test_non_admin_cannot_delete_a_report(self):
        report = self.create_report()
        self.authenticate_as(self.reporter)

        self.assertEqual(
            self.client.delete(self.report_action_url(report, "delete")).status_code,
            403,
        )

    def test_non_pending_report_cannot_be_deleted(self):
        report = self.create_report(status=ReportStatus.RESOLVED)

        self.assertEqual(
            self.client.delete(self.report_action_url(report, "delete")).status_code,
            404,
        )
