import pymupdf as fitz
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from profiles.models import (
    Application,
    CEOProfile,
    Offer,
    OfferInteraction,
    OfferStatus,
    Review,
    StudentProfile,
)

from ai_engine.services import calculate_cosine_similarity, get_recommended_offers
from ai_engine.tasks_ai.task_cv import parse_and_embed_cv
from ai_engine.tasks_ai.task_offer import parse_to_embed_offer
from ai_engine.tasks_ai.task_review import proccess_and_embed_review

from .base_ai import BaseAITestCase

User = get_user_model()


def make_test_pdf(text: str) -> SimpleUploadedFile:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 72), text)
    pdf_bytes = doc.tobytes()
    doc.close()
    return SimpleUploadedFile("cv.pdf", pdf_bytes, content_type="application/pdf")


class MatcherAndProcessingEdgeCaseTests(BaseAITestCase):
    def setUp(self):
        super().setUp()
        self.student, created = User.objects.get_or_create(
            username="abdo_dev",
            defaults={
                "email": "abdo_dev@1337.ma",
                "role": User.Role.STUDENT,
            },
        )
        if created:
            self.student.set_password("StrongPassword123!")
            self.student.save()

        self.profile, _ = StudentProfile.objects.get_or_create(user=self.student)
        self.profile.profile_details = (
            "Backend & AI engineer experienced with Python, Django, Docker, and Redis."
        )
        self.profile.cv_embedding = [1.0, 0.0] + [0.0] * 766
        self.profile.save()

        self.ceo_user, _ = User.objects.get_or_create(
            username="ceo_techcorp",
            defaults={
                "email": "ceo@techcorp.ma",
                "role": User.Role.CEO,
            },
        )
        self.ceo_profile, _ = CEOProfile.objects.get_or_create(
            user=self.ceo_user,
            defaults={"company_name": "TechCorp", "verified": True},
        )

        self.client.force_authenticate(user=self.student)
        self.recommend_url = reverse("recommendations")

    def test_matcher_ranks_closest_offer_first_and_skips_unembedded_offers(self):
        best_offer = Offer.objects.create(
            ceo=self.ceo_profile,
            title="AI Backend Intern (Django/RAG)",
            description="Build RAG pipelines in Python and Django.",
            status=OfferStatus.PUBLISHED,
            offer_embedding=[0.98, 0.02] + [0.0] * 766,
        )
        weak_offer = Offer.objects.create(
            ceo=self.ceo_profile,
            title="Graphic Design Intern",
            description="Social media banners in Photoshop.",
            status=OfferStatus.PUBLISHED,
            offer_embedding=[0.0, 1.0] + [0.0] * 766,
        )
        Offer.objects.create(
            ceo=self.ceo_profile,
            title="Pending Unembedded Offer",
            description="C++ and Linux systems.",
            offer_embedding=None,
        )

        res = self.client.get(self.recommend_url)
        self.assertEqual(res.status_code, 200)

        returned_ids = [item["offer_id"] for item in res.data["matches"]]
        self.assertEqual(returned_ids, [best_offer.id, weak_offer.id])

    def test_matcher_handles_cold_start_cv_with_missing_embedding(self):
        self.profile.profile_details = ""
        self.profile.cv_embedding = None
        self.profile.save()

        Offer.objects.create(
            ceo=self.ceo_profile,
            title="DevOps Intern",
            description="Linux, Docker, CI/CD.",
            offer_embedding=[0.5] * 768,
        )

        res = self.client.get(self.recommend_url)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["matches"], [])

    def test_dismissed_offer_is_excluded_until_student_restores_it(self):
        best_offer = Offer.objects.create(
            ceo=self.ceo_profile,
            title="Backend Intern",
            description="Python and Django.",
            status=OfferStatus.PUBLISHED,
            offer_embedding=[0.98, 0.02] + [0.0] * 766,
        )
        next_offer = Offer.objects.create(
            ceo=self.ceo_profile,
            title="DevOps Intern",
            description="Linux and Docker.",
            status=OfferStatus.PUBLISHED,
            offer_embedding=[0.0, 1.0] + [0.0] * 766,
        )
        feedback_url = reverse("recommendation-feedback", args=[best_offer.id])

        self.assertEqual(self.client.post(feedback_url).status_code, 204)
        recommendations = self.client.get(self.recommend_url)
        self.assertEqual(
            [match["offer_id"] for match in recommendations.data["matches"]],
            [next_offer.id],
        )

        self.assertEqual(self.client.delete(feedback_url).status_code, 204)
        recommendations = self.client.get(self.recommend_url)
        self.assertEqual(
            [match["offer_id"] for match in recommendations.data["matches"]],
            [best_offer.id, next_offer.id],
        )

    def test_saves_and_applications_personalize_recommendations_and_applied_is_excluded(
        self,
    ):
        self.profile.cv_embedding = [1.0, 0.8] + [0.0] * 766
        self.profile.save(update_fields=["cv_embedding"])
        cv_favorite = Offer.objects.create(
            ceo=self.ceo_profile,
            title="CV-aligned opportunity",
            description="Backend engineering.",
            status=OfferStatus.PUBLISHED,
            offer_embedding=[1.0, 0.0] + [0.0] * 766,
        )
        behavior_favorite = Offer.objects.create(
            ceo=self.ceo_profile,
            title="Saved category opportunity",
            description="Design engineering.",
            status=OfferStatus.PUBLISHED,
            offer_embedding=[0.0, 1.0] + [0.0] * 766,
        )
        applied_offer = Offer.objects.create(
            ceo=self.ceo_profile,
            title="Applied category opportunity",
            description="Design engineering.",
            status=OfferStatus.PUBLISHED,
            offer_embedding=[0.0, 1.0] + [0.0] * 766,
        )

        cold_start = get_recommended_offers(self.profile.id)
        self.assertEqual(cold_start[0]["offer_id"], cv_favorite.id)

        self.assertEqual(
            self.client.post(
                f"/api/profiles/student/offers/{behavior_favorite.id}/save/"
            ).status_code,
            204,
        )
        Application.objects.create(student=self.profile, offer=applied_offer)
        OfferInteraction.objects.create(
            student=self.profile,
            offer=applied_offer,
            action=OfferInteraction.Action.APPLY,
        )

        interactions = OfferInteraction.objects.filter(student=self.profile)
        self.assertEqual(
            set(interactions.values_list("action", flat=True)),
            {OfferInteraction.Action.SAVE, OfferInteraction.Action.APPLY},
        )
        personalized = get_recommended_offers(self.profile.id)
        self.assertEqual(personalized[0]["offer_id"], behavior_favorite.id)
        self.assertNotIn(
            applied_offer.id, [match["offer_id"] for match in personalized]
        )

    def test_matcher_zero_vector_never_produces_nan(self):
        score = calculate_cosine_similarity([0.3] * 768, [0.0] * 768)
        self.assertEqual(score, 0.0)

    def test_matcher_nan_vector_never_produces_nan(self):
        score = calculate_cosine_similarity([float("nan"), 1.0], [1.0, 0.0])
        self.assertEqual(score, 0.0)

    def test_matcher_rejects_mixed_384_and_768_dim_vectors(self):
        with self.assertRaises(ValueError):
            calculate_cosine_similarity([0.1] * 768, [0.1] * 384)

    def test_cv_offer_and_review_tasks_store_768_dim_embeddings(self):
        self.profile.cv_embedding = None
        self.profile.cv_file = make_test_pdf(
            "Experienced in Python, Django, Docker, Linux."
        )
        self.profile.save()

        offer = Offer.objects.create(
            ceo=self.ceo_profile,
            title="Cloud & DevOps Intern",
            description="Docker, Nginx, AWS, Linux pipelines.",
            offer_embedding=None,
        )
        review = Review.objects.create(
            student=self.profile,
            title="Systems Internship at Lear",
            content="Worked on embedded Linux and C++ tooling.",
            company="Lear",
            embeding=None,
        )

        self.assertTrue(parse_and_embed_cv(self.profile.id))
        self.assertTrue(parse_to_embed_offer(offer.id))
        self.assertTrue(proccess_and_embed_review(review.id))

        self.profile.refresh_from_db()
        offer.refresh_from_db()
        review.refresh_from_db()

        self.assertEqual(len(self.profile.cv_embedding), 768)
        self.assertEqual(len(offer.offer_embedding), 768)
        self.assertEqual(len(review.embeding), 768)
