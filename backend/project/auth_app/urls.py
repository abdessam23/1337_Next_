from django.urls import path

from .views import (
    ContactInfoView,
    CustomLoginView,
    FortyTwoCallbackView,
    FortyTwoLoginView,
    HealthView,
    LogoutView,
    MeView,
    RegisterView,
    VerifyEmailOTPView,
)

# from ai_engine.views import RecommendationView, CVUploadView

urlpatterns = [
    path("register/", RegisterView.as_view(), name="register"),
    path("me/", MeView.as_view(), name="me"),
    path("health/", HealthView.as_view(), name="health"),
    path("contact-info/", ContactInfoView.as_view(), name="contact_info"),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("42/login/", FortyTwoLoginView.as_view(), name="42-login"),
    path("42/callback/", FortyTwoCallbackView.as_view(), name="42-callback"),
    path("login/", CustomLoginView.as_view(), name="login"),
    path("login/verify-email/", VerifyEmailOTPView.as_view(), name="verify_email_otp"),
]
