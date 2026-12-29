from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .models import CEOProfile, Offer, OfferInteraction, OfferStatus, StudentProfile


class OfferListTests(APITestCase):
    def test_public_listing_and_read_only_access(self):
        self.assertEqual(self.client.get("/api/profiles/offers/").data, [])
        user = get_user_model().objects.create_user(
            username="offer-owner",
            email="offers@example.test",
            role="CEO",
        )
        company = CEOProfile.objects.create(user=user, company_name="Team Company")
        offer = Offer.objects.create(
            ceo=company,
            title="Backend internship",
            description="Build APIs",
            status=OfferStatus.PUBLISHED,
        )
        response = self.client.get("/api/profiles/offers/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data[0]["id"], offer.id)
        self.assertEqual(response.data[0]["company"], "Team Company")
        self.assertNotIn("requirements", response.data[0])
        self.assertNotIn("skills", response.data[0])
        self.assertEqual(self.client.post("/api/profiles/offers/", {}).status_code, 405)

    def test_student_offer_detail_and_save_record_behavior_without_duplicate_saves(
        self,
    ):
        student_user = get_user_model().objects.create_user(
            username="offer-student",
            email="student-offers@example.test",
            role="STUDENT",
        )
        student = StudentProfile.objects.create(user=student_user)
        owner = get_user_model().objects.create_user(
            username="detail-owner",
            email="detail-owner@example.test",
            role="CEO",
        )
        company = CEOProfile.objects.create(user=owner, company_name="Detail Company")
        offer = Offer.objects.create(
            ceo=company,
            title="Detail opportunity",
            description="Build APIs",
            status=OfferStatus.PUBLISHED,
        )

        self.client.force_authenticate(user=student_user)
        detail = self.client.get(f"/api/profiles/offers/{offer.id}/")
        self.assertEqual(detail.status_code, 200)
        self.assertTrue(
            OfferInteraction.objects.filter(
                student=student,
                offer=offer,
                action=OfferInteraction.Action.VIEW,
            ).exists()
        )
        for _ in range(2):
            self.assertEqual(
                self.client.post(
                    f"/api/profiles/student/offers/{offer.id}/save/"
                ).status_code,
                204,
            )
        self.assertEqual(
            OfferInteraction.objects.filter(
                student=student,
                offer=offer,
                action=OfferInteraction.Action.SAVE,
            ).count(),
            1,
        )
