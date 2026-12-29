from django.urls import path

from .views import (
    AllReportsView,
    DeleteReportedPostView,
    DeleteReportView,
    DismissReportView,
    HideReportedContentView,
    PendingReportsView,
    ReportCreateView,
    ResolvedReportsView,
    ResolveReportView,
)

urlpatterns = [
    path("all/", AllReportsView.as_view()),
    path("<int:report_id>/delete/", DeleteReportView.as_view(), name="delete-report"),
    path("<int:report_id>/hide/", HideReportedContentView.as_view()),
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
]
