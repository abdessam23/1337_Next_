from django.urls import path

# <<<<<<< HEAD
# from .student_views import StudentApplicationsView, StudentCVView,StudentSkillsView
# =======
from .student_views import StudentApplicationsView, StudentCVView, StudentSkillsView

# >>>>>>> test-full-pipeline
from .views import (
    AdminOfferDeleteView,
    AdminReviewDeleteView,
    AdminUsersView,
    CEOApplicationCVView,
    CEOApplicationDetailView,
    CEOApplicationListView,
    CEODashboardView,
    CEOOfferCloseView,
    CEOOfferDetailView,
    CEOOfferListCreateView,
    CEOProfileView,
    DeleteReportedPostView,
    DismissReportView,
    OfferDetailView,
    OfferListView,
    PendingReportsView,
    ReportCreateView,
    ResolvedReportsView,
    ResolveReportView,
    ReviewAvatarView,
    ReviewDetailView,
    ReviewListCreateView,
    StudentNotificationListView,
    StudentNotificationReadView,
    StudentOfferSaveView,
    StudentProfileEmbeddingView,
    StudentProfileView,
)

urlpatterns = [
    path("student/skills/", StudentSkillsView.as_view(), name="student-skills"),
    path(
        "student/offers/<int:offer_id>/save/",
        StudentOfferSaveView.as_view(),
        name="student-offer-save",
    ),
    path(
        "student/applications/",
        StudentApplicationsView.as_view(),
        name="student-applications",
    ),
    path("student/cv/", StudentCVView.as_view(), name="student-cv"),
    path("student/profile/", StudentProfileView.as_view()),
    path(
        "student/notifications/",
        StudentNotificationListView.as_view(),
        name="student-notifications",
    ),
    path(
        "student/notifications/<int:pk>/read/",
        StudentNotificationReadView.as_view(),
        name="student-notification-read",
    ),
    path("ceo/profile/", CEOProfileView.as_view()),
    path("admin/users/", AdminUsersView.as_view()),
    path("admin/students/<int:pk>/embedding/", StudentProfileEmbeddingView.as_view()),
    path("experiences/", ReviewListCreateView.as_view()),
    path(
        "experiences/<int:pk>/avatar/",
        ReviewAvatarView.as_view(),
        name="review-avatar",
    ),
    path("experiences/<int:pk>/", ReviewDetailView.as_view()),
    path("offers/", OfferListView.as_view()),
    path("offers/<int:pk>/", OfferDetailView.as_view(), name="offer-detail"),
    path("ceo/offers/", CEOOfferListCreateView.as_view(), name="ceo-offers"),
    path("ceo/offers/<int:pk>/", CEOOfferDetailView.as_view(), name="ceo-offer-detail"),
    path(
        "ceo/applications/<int:pk>/cv/",
        CEOApplicationCVView.as_view(),
        name="ceo-application-cv",
    ),
    path(
        "ceo/applications/<int:pk>/",
        CEOApplicationDetailView.as_view(),
        name="ceo-application-detail",
    ),
    path(
        "ceo/applications/", CEOApplicationListView.as_view(), name="ceo-applications"
    ),
    path("ceo/dashboard/", CEODashboardView.as_view(), name="ceo-dashboard"),
    path("", ReportCreateView.as_view(), name="create-report"),
    # admin lists
    path("resolved/", ResolvedReportsView.as_view(), name="resolved-list"),
    path("pending/", PendingReportsView.as_view(), name="pending-report"),
    path(
        "<int:report_id>/resolve/", ResolveReportView.as_view(), name="resolve-report"
    ),
    path(
        "<int:report_id>/dismiss/", DismissReportView.as_view(), name="dismiss-report"
    ),
    path(
        "<int:report_id>/delete-post/",
        DeleteReportedPostView.as_view(),
        name="delete-reported-post",
    ),
    path(
        "ceo/offers/<int:pk>/close/",
        CEOOfferCloseView.as_view(),
        name="ceo-offer-close",
    ),
    # admin delete posts
    path(
        "admin/offers/<int:pk>/delete/",
        AdminOfferDeleteView.as_view(),
        name="admin-offer-delete",
    ),
    path(
        "admin/reviews/<int:pk>/delete/",
        AdminReviewDeleteView.as_view(),
        name="admin-review-delete",
    ),
]
