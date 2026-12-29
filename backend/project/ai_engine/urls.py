from django.urls import path

from .tasks_ai.chatbot_to_view import rag_chatbot_view
from .views import (
    CVUploadView,
    ExperienceCreateView,
    RecommendationFeedbackView,
    RecommendationView,
)

urlpatterns = [
    path("recommendations/", RecommendationView.as_view(), name="recommendations"),
    path(
        "recommendations/<int:offer_id>/dismiss/",
        RecommendationFeedbackView.as_view(),
        name="recommendation-feedback",
    ),
    path("upload-cv/", CVUploadView.as_view(), name="upload-cv"),
    path("experiences/", ExperienceCreateView.as_view(), name="experiences-list"),
    path("chatbot/", rag_chatbot_view, name="rag-chatbot"),
]
