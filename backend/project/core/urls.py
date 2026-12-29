from auth_app.views import (
    AvatarView,
    CustomLoginView,
    FortyTwoCallbackView,
    FortyTwoLoginView,
    HealthView,
    LogoutView,
    MeView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    RegisterView,
    RejectEmailView,
    ResendVerificationView,
    VerifyEmailOTPView,
    VerifyEmailView,
)
from django.contrib import admin
from django.urls import include, path
from rest_framework_simplejwt.views import TokenRefreshView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/health/", HealthView.as_view()),
    path("api/auth/register/", RegisterView.as_view()),
    path("api/auth/verify-email/", VerifyEmailView.as_view()),
    path("api/auth/reject-email/", RejectEmailView.as_view()),
    path("api/auth/resend-verification/", ResendVerificationView.as_view()),
    path("api/auth/password-reset/", PasswordResetRequestView.as_view()),
    path("api/auth/password-reset/confirm/", PasswordResetConfirmView.as_view()),
    # ------------------------------------------------------------------
    path("api/auth/login/", CustomLoginView.as_view(), name="login"),
    path(
        "api/auth/login/verify-email/",
        VerifyEmailOTPView.as_view(),
        name="verify_email_otp",
    ),
    # ------------------------------------------------------------------
    path("api/auth/refresh/", TokenRefreshView.as_view()),
    path("api/auth/me/", MeView.as_view()),
    path("api/auth/avatar/", AvatarView.as_view()),
    path("api/auth/logout/", LogoutView.as_view()),
    path("api/auth/42/login/", FortyTwoLoginView.as_view(), name="42-login"),
    path("api/auth/42/callback/", FortyTwoCallbackView.as_view(), name="42-callback"),
    path("api/auth/", include("auth_app.urls")),
    path("api/ai/", include("ai_engine.urls")),
    path("api/profiles/", include("profiles.urls")),
    path("api/admin/", include("adminpanel.urls")),
    # path("api/reports/", __import__("adminpanel.views", fromlist=["ReportCreateView"]).ReportCreateView.as_view()),
    # path("api/upload-cv/", include("ai_engine.urls")),
    # path("api/recommendations/", include("ai_engine.urls")),
    path("api/auth/avatar/", AvatarView.as_view()),
    path("api/reports/", include("profiles.report_urls")),
]
