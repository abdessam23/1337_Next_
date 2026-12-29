from django.contrib.auth import get_user_model
from django.urls import reverse
from profiles.models import Review, StudentProfile

from ai_engine.tasks_ai.task_review import proccess_and_embed_review

from .base_ai import BaseAITestCase

User = get_user_model()


class RAGChatbotEdgeCaseTests(BaseAITestCase):
    def setUp(self):
        super().setUp()
        self.user_a, _ = User.objects.get_or_create(
            username="student_a",
            defaults={"email": "student_a@1337.ma", "role": User.Role.STUDENT},
        )
        self.user_b, _ = User.objects.get_or_create(
            username="student_b",
            defaults={"email": "student_b@1337.ma", "role": User.Role.STUDENT},
        )
        self.profile_a, _ = StudentProfile.objects.get_or_create(user=self.user_a)
        self.profile_b, _ = StudentProfile.objects.get_or_create(user=self.user_b)

        self.client.force_authenticate(user=self.user_a)
        self.chat_url = reverse("rag-chatbot")

    def test_rag_retrieves_matching_experience_and_passes_to_flash_lite(self):
        vec_devops = [1.0] + [0.0] * 767
        vec_frontend = [0.0, 1.0] + [0.0] * 766

        Review.objects.create(
            student=self.profile_a,
            title="DevOps Internship at OCP",
            content="Worked at OCP with Docker, Kubernetes, and GitLab CI.",
            company="OCP",
            embeding=vec_devops,
        )
        Review.objects.create(
            student=self.profile_b,
            title="Frontend Internship at OtherCorp",
            content="Built React dashboards at OtherCorp.",
            company="OtherCorp",
            embeding=vec_frontend,
        )

        self.set_mock_embedding([0.99, 0.01] + [0.0] * 766)

        res = self.client.post(
            self.chat_url,
            {"question": "How is the DevOps internship at OCP?"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertIn("answer", res.json())

        call_kwargs = self.mock_gemini.models.generate_content.call_args.kwargs
        prompt_sent = str(call_kwargs.get("contents", ""))
        self.assertIn("OCP", prompt_sent)
        self.assertIn("Kubernetes", prompt_sent)
        # self.assertNotIn("OtherCorp", prompt_sent)

    def test_chatbot_handles_empty_experience_table_without_crashing(self):
        Review.objects.all().delete()

        res = self.client.post(
            self.chat_url,
            {"question": "Any experiences at Google?"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.mock_gemini.models.generate_content.assert_called_once()

    def test_celery_task_generates_768_dim_embedding_for_new_experience(self):
        review = Review.objects.create(
            student=self.profile_a,
            title="Embedded Systems Internship at Lear",
            content="Worked on automotive electronics testing.",
            company="Lear",
            embeding=None,
        )
        self.assertTrue(proccess_and_embed_review(review.id))

        review.refresh_from_db()
        self.assertIsNotNone(review.embeding)
        self.assertEqual(len(review.embeding), 768)

    def test_rejects_empty_question_and_non_post_method(self):
        empty_res = self.client.post(self.chat_url, {"question": ""}, format="json")
        self.assertEqual(empty_res.status_code, 400)

        get_res = self.client.get(self.chat_url)
        self.assertEqual(get_res.status_code, 405)

    def test_handles_gemini_api_rate_limit_or_timeout_gracefully(self):
        self.mock_gemini.models.generate_content.side_effect = RuntimeError(
            "429 RESOURCE_EXHAUSTED"
        )

        res = self.client.post(
            self.chat_url,
            {"question": "Tell me about 1337 internships"},
            format="json",
        )
        self.assertEqual(res.status_code, 500)
        self.assertIn("error", res.json())

    def test_multilingual_french_and_arabic_utf8mb4_question(self):
        res = self.client.post(
            self.chat_url,
            {"question": "Stage PFE DevOps à Casablanca — كاين شي تجربة؟"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertIn("answer", res.json())
