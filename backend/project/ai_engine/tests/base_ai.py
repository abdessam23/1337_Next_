from unittest.mock import MagicMock, patch

from django.test import override_settings
from rest_framework.test import APITestCase


@override_settings(
    CELERY_TASK_ALWAYS_EAGER=True,
    CELERY_TASK_EAGER_PROPAGATES=True,
)
class BaseAITestCase(APITestCase):
    def setUp(self):
        super().setUp()
        self.default_vector = [0.1] * 768

        # Patch embed_text_data across ai_utils and all task modules
        self.embed_patchers = [
            patch("ai_engine.ai_utils.embed_text_data", side_effect=self._mock_embed),
            patch(
                "ai_engine.tasks_ai.task_cv.embed_text_data",
                side_effect=self._mock_embed,
            ),
            patch(
                "ai_engine.tasks_ai.task_offer.embed_text_data",
                side_effect=self._mock_embed,
            ),
            patch(
                "ai_engine.tasks_ai.task_review.embed_text_data",
                side_effect=self._mock_embed,
            ),
            patch(
                "ai_engine.tasks_ai.chatbot_to_view.embed_text_data",
                side_effect=self._mock_embed,
            ),
        ]
        for p in self.embed_patchers:
            p.start()

        # Patch Gemini Flash-Lite generation in chatbot_to_view
        self.gemini_patcher = patch("ai_engine.tasks_ai.chatbot_to_view.genai.Client")
        self.mock_gemini = self.gemini_patcher.start().return_value
        mock_gen = MagicMock()
        mock_gen.text = (
            "Based on 1337 student experiences, OCP offers strong DevOps mentorship."
        )
        self.mock_gemini.models.generate_content.return_value = mock_gen

    def _mock_embed(self, text: str):
        if not text:
            return []
        return list(self.default_vector)

    def tearDown(self):
        for p in self.embed_patchers:
            p.stop()
        self.gemini_patcher.stop()
        super().tearDown()

    def set_mock_embedding(self, vector: list[float]):
        self.default_vector = list(vector)
