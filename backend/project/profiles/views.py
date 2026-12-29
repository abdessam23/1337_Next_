import logging
import mimetypes

from ai_engine.tasks import trait_offer
from auth_app.models import User
from auth_app.serializers import UserSerializer
from django.db import transaction
from django.db.models import Count, Q
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.filters import OrderingFilter
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    Application,
    ApplicationNotification,
    ApplicationStatus,
    CEOProfile,
    Offer,
    OfferInteraction,
    OfferStatus,
    Report,
    ReportStatus,
    Review,
    StudentProfile,
)
from .permissions import IsAdmin, IsCEO, IsStudent
from .serializers import (
    ApplicationDecisionSerializer,
    ApplicationNotificationSerializer,
    CEOApplicationSerializer,
    CEOProfileSerializer,
    OfferSerializer,
    ReportSerializer,
    ReviewSerializer,
    StudentProfileEmbeddingSerializer,
    StudentProfileSerializer,
)


# Create your views here.
class StudentProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = StudentProfileSerializer
    permission_classes = (IsStudent,)

    def get_object(self):
        return get_object_or_404(StudentProfile, user=self.request.user)


class CEOProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = CEOProfileSerializer
    permission_classes = (IsCEO,)

    def get_object(self):
        return get_object_or_404(CEOProfile, user=self.request.user)


class AdminUsersView(generics.ListAPIView):
    serializer_class = UserSerializer
    permission_classes = (IsAdmin,)

    def get_queryset(self):
        return User.objects.all()


class StudentProfileEmbeddingView(generics.RetrieveUpdateAPIView):
    """Admin/AI-system endpoint to read or update a student's CV embedding.

    Students cannot reach this view; `cv_embedding` is read-only in the
    student-facing serializer, so it cannot be tampered with there either.
    """

    serializer_class = StudentProfileEmbeddingSerializer
    permission_classes = (IsAdmin,)

    def get_object(self):
        return get_object_or_404(StudentProfile, pk=self.kwargs["pk"])


class StudentNotificationListView(generics.ListAPIView):
    permission_classes = (IsStudent,)
    serializer_class = ApplicationNotificationSerializer

    def get_queryset(self):
        return ApplicationNotification.objects.filter(
            student__user=self.request.user
        ).select_related("application__offer")


class StudentNotificationReadView(APIView):
    permission_classes = (IsStudent,)

    def post(self, request, pk):
        notification = get_object_or_404(
            ApplicationNotification,
            pk=pk,
            student__user=request.user,
        )
        if not notification.is_read:
            notification.is_read = True
            notification.save(update_fields=["is_read"])
        return Response(ApplicationNotificationSerializer(notification).data)


class ReviewListCreateView(generics.ListCreateAPIView):
    serializer_class = ReviewSerializer
    permission_classes = (IsStudent,)
    filter_backends = (DjangoFilterBackend, OrderingFilter)
    ordering_fields = ("created_at",)
    ordering = ("-created_at",)

    def get_queryset(self):
        return (
            Review.objects.filter(moderation_status="visible")
            .select_related("student__user")
            .all()
        )

    def perform_create(self, serializer):
        student_profile = get_object_or_404(StudentProfile, user=self.request.user)
        serializer.save(student=student_profile)


class ReviewAvatarView(APIView):
    permission_classes = (IsStudent,)

    def get(self, request, pk):
        review = get_object_or_404(
            Review.objects.select_related("student__user"),
            pk=pk,
            moderation_status="visible",
            is_anonymous=False,
        )
        picture = review.student.user.profile_picture
        if not picture:
            return Response(status=404)
        try:
            stream = picture.open("rb")
        except FileNotFoundError:
            return Response(status=404)
        response = FileResponse(
            stream,
            content_type=mimetypes.guess_type(picture.name)[0]
            or "application/octet-stream",
        )
        response["Cache-Control"] = "private, no-store"
        response["X-Content-Type-Options"] = "nosniff"
        return response


class ReviewDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ReviewSerializer
    permission_classes = (IsStudent,)

    def get_queryset(self):
        # Only the author can retrieve/edit/delete their own review.
        return Review.objects.filter(student__user=self.request.user).select_related(
            "student__user"
        )

    def perform_update(self, serializer):
        instance = serializer.save()
        # Re-trigger AI embedding so recommendations stay in sync.
        try:
            from ai_engine.tasks_ai.task_review import proccess_and_embed_review

            proccess_and_embed_review(instance.id)
        except Exception:
            logger = logging.getLogger(__name__)
            logger.exception("Failed to re-embed review %s", instance.id)


class OfferListView(generics.ListAPIView):
    serializer_class = OfferSerializer
    permission_classes = (AllowAny,)

    def get_queryset(self):
        return (
            Offer.objects.filter(
                moderation_status=Offer.MODERATION_VISIBLE,
                status=OfferStatus.PUBLISHED,
            )
            .select_related("ceo")
            .order_by("-created_at")
        )


class OfferDetailView(generics.RetrieveAPIView):
    serializer_class = OfferSerializer
    permission_classes = (AllowAny,)
    queryset = Offer.objects.filter(
        moderation_status=Offer.MODERATION_VISIBLE,
        status=OfferStatus.PUBLISHED,
    ).select_related("ceo")

    def retrieve(self, request, *args, **kwargs):
        offer = self.get_object()
        response = Response(self.get_serializer(offer).data)
        if request.user.is_authenticated:
            student = StudentProfile.objects.filter(user=request.user).first()
            if student:
                OfferInteraction.objects.create(
                    student=student,
                    offer=offer,
                    action=OfferInteraction.Action.VIEW,
                )
        return response


class StudentOfferSaveView(APIView):
    permission_classes = (IsStudent,)

    def post(self, request, offer_id):
        with transaction.atomic():
            student = get_object_or_404(
                StudentProfile.objects.select_for_update(),
                user=request.user,
            )
            offer = get_object_or_404(
                Offer,
                pk=offer_id,
                status=OfferStatus.PUBLISHED,
                moderation_status=Offer.MODERATION_VISIBLE,
            )
            OfferInteraction.objects.get_or_create(
                student=student,
                offer=offer,
                action=OfferInteraction.Action.SAVE,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


class CEOOfferListCreateView(generics.ListCreateAPIView):
    serializer_class = OfferSerializer
    permission_classes = (IsCEO,)

    def get_queryset(self):
        return Offer.objects.filter(ceo__user=self.request.user).order_by("-created_at")

    # def perform_create(self, serializer):
    #     offer = serializer.save(
    #         ceo=self.request.user.ceoprofile
    #     )
    # <<<<<<< HEAD
    def perform_create(self, serializer):
        instance = serializer.save(ceo=self.request.user.ceoprofile)
        transaction.on_commit(lambda: trait_offer.delay(instance.id))


# =======
#         transaction.on_commit(lambda: queue_offer_embedding(offer.id))
# >>>>>>> medel


class CEOOfferDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = OfferSerializer
    permission_classes = (IsCEO,)

    def get_queryset(self):
        return Offer.objects.filter(ceo__user=self.request.user)

    def perform_update(self, serializer):
        description_changed = (
            "description" in serializer.validated_data
            and serializer.validated_data["description"]
            != serializer.instance.description
        )
        instance = serializer.save()
        if description_changed:
            transaction.on_commit(lambda: trait_offer.delay(instance.id))

    def perform_destroy(self, instance):
        # Preserve offers that already have applications.
        if instance.applications.exists():
            raise ValidationError(
                "This offer has applications. Close it instead of deleting it."
            )

        instance.delete()


# admin deletion of posts
class AdminOfferDeleteView(generics.DestroyAPIView):
    """Admin can force-delete an offer, even if it has applications."""

    permission_classes = (IsAdmin,)
    queryset = Offer.objects.all()

    def perform_destroy(self, instance):
        # Cascade removes related applications automatically.
        instance.delete()


class AdminReviewDeleteView(generics.DestroyAPIView):
    """Admin can delete any student review."""

    permission_classes = (IsAdmin,)
    queryset = Review.objects.all()


class CEOOfferCloseView(APIView):
    permission_classes = (IsCEO,)

    def post(self, request, pk):
        offer = get_object_or_404(Offer, pk=pk, ceo__user=request.user)
        if offer.status == OfferStatus.CANCEL:
            return Response({"detail": "Offer is already closed."}, status=400)
        offer.status = OfferStatus.CANCEL
        offer.save(update_fields=["status"])
        return Response(OfferSerializer(offer).data)


class PublicOfferListView(generics.ListAPIView):
    serializer_class = OfferSerializer
    permission_classes = (AllowAny,)

    def get_queryset(self):
        return (
            Offer.objects.filter(status="PUBLISHED")
            .select_related("ceo")
            .order_by("-created_at")
        )


class CEOApplicationListView(generics.ListAPIView):
    serializer_class = CEOApplicationSerializer
    permission_classes = (IsCEO,)

    def get_queryset(self):
        queryset = (
            Application.objects.filter(offer__ceo__user=self.request.user)
            .select_related("student__user", "offer", "offer__ceo")
            .prefetch_related("student__skills")
            .order_by("-applied_at")
        )

        # Filter by offer
        offer_id = self.request.query_params.get("offer")
        if offer_id:
            queryset = queryset.filter(offer_id=offer_id)

        # Filter by decision
        decision = self.request.query_params.get("decision")
        if decision:
            queryset = queryset.filter(decision=decision)

        return queryset


class CEOApplicationCVView(APIView):
    permission_classes = (IsCEO,)

    def get(self, request, pk):
        application = get_object_or_404(
            Application.objects.select_related("student"),
            pk=pk,
            offer__ceo__user=request.user,
        )
        cv_file = application.student.cv_file
        if not cv_file:
            return Response({"detail": "No candidate CV is available."}, status=404)

        try:
            stream = cv_file.open("rb")
        except FileNotFoundError:
            return Response({"detail": "Candidate CV file not found."}, status=404)

        response = FileResponse(
            stream,
            content_type="application/pdf",
            as_attachment=False,
            filename=cv_file.name.rsplit("/", 1)[-1],
        )
        response["Cache-Control"] = "private, no-store"
        response["X-Content-Type-Options"] = "nosniff"
        return response


class CEOApplicationDetailView(generics.RetrieveUpdateAPIView):
    permission_classes = (IsCEO,)

    def get_queryset(self):
        return (
            Application.objects.filter(offer__ceo__user=self.request.user)
            .select_related("student__user", "offer", "offer__ceo")
            .prefetch_related("student__skills")
        )

    def get_serializer_class(self):
        if self.request.method in ["PATCH", "PUT"]:
            return ApplicationDecisionSerializer

        return CEOApplicationSerializer

    @transaction.atomic
    def perform_update(self, serializer):
        application = self.get_object()
        old_decision = application.decision

        updated_application = serializer.save()

        if (
            old_decision == ApplicationStatus.IN_PROGRESS
            and updated_application.decision == ApplicationStatus.ACCEPTED
        ):
            company = updated_application.offer.ceo
            ApplicationNotification.objects.create(
                student=updated_application.student,
                application=updated_application,
                message=(
                    f"Congratulations! Your application for "
                    f"{updated_application.offer.title} at "
                    f"{company.company_name} has been accepted."
                ),
                contact_email=company.user.email,
            )


class CEODashboardView(APIView):
    permission_classes = (IsCEO,)

    def get(self, request):
        # Get all offers belonging to the logged-in CEO
        offers = Offer.objects.filter(ceo__user=request.user)

        # Get all applications received for these offers
        applications = Application.objects.filter(offer__ceo__user=request.user)

        # Calculate dashboard statistics
        stats = {
            "open_offers": offers.filter(status=OfferStatus.PUBLISHED).count(),
            "total_applications": applications.count(),
            "accepted_candidates": applications.filter(
                decision=ApplicationStatus.ACCEPTED
            ).count(),
        }

        # Offers with pending applications
        offers_to_review = offers.annotate(
            pending_count=Count(
                "applications",
                filter=Q(applications__decision=ApplicationStatus.IN_PROGRESS),
            )
        ).filter(pending_count__gt=0)

        attention = []

        for offer in offers_to_review:
            attention.append(
                {
                    "id": offer.id,
                    "title": offer.title,
                    "type": "applications",
                    "count": offer.pending_count,
                }
            )

        # Draft offers that need to be completed
        draft_offers = offers.filter(status=OfferStatus.DRAFT)

        for offer in draft_offers:
            attention.append(
                {
                    "id": offer.id,
                    "title": offer.title,
                    "type": "draft",
                    "count": 0,
                }
            )

        return Response(
            {
                "company_name": request.user.ceoprofile.company_name,
                "stats": stats,
                "attention": attention,
            }
        )


# user can create report:
class ReportCreateView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request):
        serializer = ReportSerializer(data=request.data, context={"request": request})

        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# List pending reports (Admin)


class PendingReportsView(APIView):
    permission_classes = (IsAdmin,)

    def get(self, request):
        reports = (
            Report.objects.filter(status=ReportStatus.PENDING)
            .select_related("reporter", "reported_user", "review", "offer")
            .order_by("-created_at")
        )

        serializer = ReportSerializer(reports, many=True)

        return Response(serializer.data, status=status.HTTP_200_OK)


# List resolved reports (Admin)


class ResolvedReportsView(APIView):
    permission_classes = (IsAdmin,)

    def get(self, request):
        reports = (
            Report.objects.filter(status=ReportStatus.RESOLVED)
            .select_related("reporter", "reported_user", "review", "offer")
            .order_by("-created_at")
        )

        serializer = ReportSerializer(reports, many=True)

        return Response(serializer.data, status=status.HTTP_200_OK)


# Resolve a report (Done button)


# This is when Admin reviews the report and decides it's handled, but doesn't necessarily delete the post.
class ResolveReportView(APIView):
    permission_classes = (IsAdmin,)

    def patch(self, request, report_id):
        try:
            report = Report.objects.get(id=report_id, status=ReportStatus.PENDING)
        except Report.DoesNotExist:
            return Response(
                {"error": "Pending report not found."}, status=status.HTTP_404_NOT_FOUND
            )

        report.status = ReportStatus.RESOLVED
        report.save(update_fields=["status"])

        return Response(
            {"message": "Report resolved successfully."}, status=status.HTTP_200_OK
        )


# Dismiss a report
class DismissReportView(APIView):
    permission_classes = (IsAdmin,)

    def patch(self, request, report_id):
        try:
            report = Report.objects.get(id=report_id, status=ReportStatus.PENDING)
        except Report.DoesNotExist:
            return Response(
                {"error": "Pending report not found."}, status=status.HTTP_404_NOT_FOUND
            )

        report.status = ReportStatus.DISMISSED
        report.save(update_fields=["status"])

        return Response(
            {"message": "Report dismissed successfully."}, status=status.HTTP_200_OK
        )


# delete the reposted post


class DeleteReportedPostView(APIView):
    permission_classes = (IsAdmin,)

    def delete(self, request, report_id):
        try:
            report = Report.objects.get(id=report_id, status=ReportStatus.PENDING)
        except Report.DoesNotExist:
            return Response(
                {"error": "Pending report not found."}, status=status.HTTP_404_NOT_FOUND
            )

        if report.reported_item == "STUDENT_REVIEW":
            if not report.review:
                return Response(
                    {"error": "The reported review no longer exists."},
                    status=status.HTTP_404_NOT_FOUND,
                )
            content_type = "review"

        elif report.reported_item == "INTERNSHIP_OFFER":
            if not report.offer:
                return Response(
                    {"error": "The reported offer no longer exists."},
                    status=status.HTTP_404_NOT_FOUND,
                )
            content_type = "offer"

        else:
            return Response(
                {"error": "This report does not contain a post to delete."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            if content_type == "review":
                report.review.delete()

            elif content_type == "offer":
                report.offer.delete()

            report.refresh_from_db()  # Clear the cached object deleted through SET_NULL.
            report.status = ReportStatus.RESOLVED
            report.save(update_fields=["status"])

        return Response(
            {"message": f"Reported {content_type} deleted and report resolved."},
            status=status.HTTP_200_OK,
        )


class DeleteReportView(APIView):
    permission_classes = (IsAdmin,)

    def delete(self, request, report_id):
        try:
            report = Report.objects.get(id=report_id, status=ReportStatus.PENDING)
        except Report.DoesNotExist:
            return Response(
                {"error": "Pending report not found."}, status=status.HTTP_404_NOT_FOUND
            )

        report.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AllReportsView(APIView):
    permission_classes = (IsAdmin,)

    def get(self, request):
        from .serializers import AdminReportSerializer

        reports = Report.objects.select_related(
            "reporter", "reported_user", "review__student__user", "offer__ceo__user"
        ).order_by("-created_at", "-pk")
        return Response(AdminReportSerializer(reports, many=True).data)


class HideReportedContentView(APIView):
    permission_classes = (IsAdmin,)

    def patch(self, request, report_id):
        from adminpanel.views import log_admin_action
        from django.utils import timezone

        with transaction.atomic():
            report = get_object_or_404(
                Report.objects.select_for_update(),
                pk=report_id,
                status=ReportStatus.PENDING,
            )
            content = (
                report.review
                if report.reported_item == "STUDENT_REVIEW"
                else report.offer
                if report.reported_item == "INTERNSHIP_OFFER"
                else None
            )
            if content is None:
                return Response(
                    {"error": "This report has no available content to hide."},
                    status=400,
                )
            content.moderation_status = "hidden"
            content.moderated_by = request.user
            content.moderated_at = timezone.now()
            content.moderation_reason = report.message[:255]
            content.save(
                update_fields=[
                    "moderation_status",
                    "moderated_by",
                    "moderated_at",
                    "moderation_reason",
                ]
            )
            report.status = ReportStatus.RESOLVED
            report.save(update_fields=["status"])
            log_admin_action(
                request,
                "hide_reported_content",
                target=content,
                details={"report_id": report.id},
            )
        return Response({"message": "Content hidden and report resolved."})
