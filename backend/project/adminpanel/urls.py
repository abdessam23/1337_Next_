from django.urls import path

# <<<<<<< HEAD
# from .views import OverviewView, UserListView, UserDetailView, UserUpdateView, UserDeleteView, ForcePasswordResetView, AuditLogView, RecruiterListView, ResendInvitationView, InactiveCEOListView, CEOApproveView, ModerationReportListView, ModerationReportDetailView, ResolveReportView, ModerationContentView, SetContentStatusView
# =======
from .views import (
    AuditLogView,
    CEOApproveView,
    CEOCancelView,
    ForcePasswordResetView,
    InactiveCEOListView,
    ModerationContentView,
    ModerationReportDetailView,
    ModerationReportListView,
    OverviewView,
    RecruiterListView,
    ResendInvitationView,
    ResolveReportView,
    SetContentStatusView,
    UserDeleteView,
    UserDetailView,
    UserListView,
    UserUpdateView,
)

urlpatterns = [
    path("recruiters/inactive/", InactiveCEOListView.as_view()),
    path("recruiters/<int:pk>/approve/", CEOApproveView.as_view()),
    path("recruiters/<int:pk>/cancel/", CEOCancelView.as_view()),
    path("overview/", OverviewView.as_view()),
    path("users/", UserListView.as_view()),
    path("users/<int:pk>/", UserDetailView.as_view()),
    path("users/<int:pk>/update/", UserUpdateView.as_view()),
    path("users/<int:pk>/delete/", UserDeleteView.as_view()),
    path("users/<int:pk>/force-password-reset/", ForcePasswordResetView.as_view()),
    path("audit-log/", AuditLogView.as_view()),
    path("moderation/reports/", ModerationReportListView.as_view()),
    path("moderation/reports/<int:pk>/", ModerationReportDetailView.as_view()),
    path("moderation/reports/<int:pk>/resolve/", ResolveReportView.as_view()),
    path("moderation/content/", ModerationContentView.as_view()),
    path(
        "moderation/content/<str:type>/<int:id>/set-status/",
        SetContentStatusView.as_view(),
    ),
    path("recruiters/", RecruiterListView.as_view()),
    path("recruiters/inactive/", InactiveCEOListView.as_view()),
    path("recruiters/<int:pk>/approve/", CEOApproveView.as_view()),
    path("recruiters/<int:pk>/resend-invitation/", ResendInvitationView.as_view()),
]
