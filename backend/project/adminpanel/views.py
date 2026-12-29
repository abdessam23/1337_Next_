import logging
from datetime import timedelta

from auth_app.models import User
from django.core.exceptions import ObjectDoesNotExist
from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import generics
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import AdminAuditLog
from .permissions import IsPlatformAdmin
from .serializers import (
    AdminAuditLogSerializer,
    AdminUserSerializer,
    RecruiterSerializer,
)

logger = logging.getLogger(__name__)


class StandardPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100


def log_admin_action(request, action, target=None, details=None):
    ip = request.META.get("REMOTE_ADDR")
    target_type = ""
    target_id = ""
    if target is not None:
        target_type = target.__class__.__name__
        target_id = str(getattr(target, "pk", ""))
    AdminAuditLog.objects.create(
        actor=request.user
        if getattr(request, "user", None) and request.user.is_authenticated
        else None,
        action=action,
        target_type=target_type,
        target_id=target_id,
        details=details or {},
        ip_address=ip,
    )


class OverviewView(APIView):
    permission_classes = (IsPlatformAdmin,)

    def get(self, request):
        from profiles.models import Report as CurrentReport

        now = timezone.now()
        last7 = now - timedelta(days=7)
        last30 = now - timedelta(days=30)
        total = User.objects.count()
        by_role = User.objects.values("role").annotate(c=Count("id"))
        role_counts = {"students": 0, "recruiters": 0, "admins": 0}
        for r in by_role:
            if r["role"] == "STUDENT":
                role_counts["students"] += r["c"]
            elif r["role"] == "CEO":
                role_counts["recruiters"] += r["c"]
            elif r["role"] == "ADMIN":
                role_counts["admins"] += r["c"]
        role_counts["admins"] += User.objects.filter(
            Q(is_staff=True) | Q(is_superuser=True)
        ).count()
        active = User.objects.filter(is_active=True).count()
        suspended = User.objects.filter(is_active=False).count()
        new7 = User.objects.filter(date_joined__gte=last7).count()
        new30 = User.objects.filter(date_joined__gte=last30).count()
        # signups per day last 30
        series = []
        for i in range(29, -1, -1):
            day = (now - timedelta(days=i)).date()
            cnt = User.objects.filter(date_joined__date=day).count()
            series.append({"date": str(day), "count": cnt})
        return Response(
            {
                "total_users": total,
                "users_by_role": role_counts,
                "active_users": active,
                "suspended_users": suspended,
                "new_users_last_7_days": new7,
                "new_users_last_30_days": new30,
                "pending_reports": CurrentReport.objects.filter(
                    status="PENDING"
                ).count(),
                "signups_per_day": series,
            }
        )


class UserListView(generics.ListAPIView):
    permission_classes = (IsPlatformAdmin,)
    serializer_class = AdminUserSerializer
    pagination_class = StandardPagination
    queryset = User.objects.all()

    def get_queryset(self):
        qs = User.objects.all()
        search = self.request.query_params.get("search")
        if search:
            qs = qs.filter(
                Q(username__icontains=search)
                | Q(email__icontains=search)
                | Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
            )
        role = self.request.query_params.get("role")
        if role:
            qs = qs.filter(role=role)
        is_active = self.request.query_params.get("is_active")
        if is_active is not None:
            qs = qs.filter(is_active=is_active.lower() == "true")
        is_verified = self.request.query_params.get("is_email_verified")
        if is_verified is not None:
            verified = is_verified.lower() == "true"
            if verified:
                qs = qs.filter(
                    email_verification_status=User.EmailVerificationStatus.VERIFIED
                )
            else:
                qs = qs.exclude(
                    email_verification_status=User.EmailVerificationStatus.VERIFIED
                )
        ordering = self.request.query_params.get("ordering", "-date_joined")
        if ordering in ("date_joined", "-date_joined", "last_login", "-last_login"):
            qs = qs.order_by(ordering)
        return qs


class UserDetailView(generics.RetrieveAPIView):
    permission_classes = (IsPlatformAdmin,)
    serializer_class = AdminUserSerializer
    queryset = User.objects.all()


class UserUpdateView(generics.UpdateAPIView):
    permission_classes = (IsPlatformAdmin,)
    serializer_class = AdminUserSerializer
    queryset = User.objects.all()
    http_method_names = ("patch",)

    def update(self, request, *args, **kwargs):
        user = self.get_object()
        data = request.data
        reason = data.get("reason", "")
        if not isinstance(reason, str) or len(reason) > 1000:
            return Response(
                {"reason": ["Reason must be at most 1000 characters."]}, status=400
            )
        # self protection
        if user == request.user:
            if data.get("is_active") is False:
                return Response({"detail": "Cannot suspend yourself."}, status=400)
            if "role" in data and data.get("role") != user.role:
                return Response({"detail": "Cannot change your own role."}, status=400)
        # superuser protection
        if user.is_superuser and user != request.user and not request.user.is_superuser:
            return Response(
                {"detail": "Only superuser can edit superuser."}, status=403
            )
        # last superuser
        if (
            user.is_superuser
            and "role" in data
            and data.get("role") != "ADMIN"
            and User.objects.filter(is_superuser=True).count() <= 1
        ):
            return Response({"detail": "Cannot demote last superuser."}, status=400)
        # grant/remove admin requires superuser
        if (
            "role" in data
            and data.get("role") == "ADMIN"
            and not request.user.is_superuser
            and not user.is_staff
        ):
            return Response({"detail": "Only superuser can grant admin."}, status=403)
        if (
            "role" in data
            and data.get("role") != "ADMIN"
            and user.is_staff
            and not request.user.is_superuser
        ):
            return Response({"detail": "Only superuser can remove admin."}, status=403)
        # uniqueness
        if (
            "username" in data
            and data.get("username")
            and data.get("username") != user.username
            and User.objects.filter(username=data.get("username"))
            .exclude(pk=user.pk)
            .exists()
        ):
            return Response({"username": ["Username already exists."]}, status=400)
        if "email" in data and data.get("email"):
            new_email = data.get("email").lower()
            if (
                User.objects.filter(email__iexact=new_email)
                .exclude(pk=user.pk)
                .exists()
            ):
                return Response({"email": ["Email already exists."]}, status=400)
        with transaction.atomic():
            if "username" in data and data.get("username"):
                user.username = data.get("username")
            if "email" in data and data.get("email"):
                user.email = data.get("email").lower()
            if "first_name" in data:
                user.first_name = data.get("first_name")
            if "last_name" in data:
                user.last_name = data.get("last_name")
            if "is_active" in data:
                user.is_active = bool(data.get("is_active"))
            if "role" in data and data.get("role"):
                user.role = data.get("role")
                if data.get("role") == "ADMIN":
                    user.is_staff = True
            if ("new_password" in data or "password" in data) and (
                data.get("new_password") or data.get("password")
            ):
                from django.contrib.auth.password_validation import validate_password
                from django.core.exceptions import ValidationError

                try:
                    validate_password(
                        data.get("new_password") or data.get("password"), user
                    )
                except ValidationError as e:
                    return Response({"password": list(e.messages)}, status=400)
                user.set_password(data.get("new_password") or data.get("password"))
                # invalidate tokens
                from rest_framework_simplejwt.token_blacklist.models import (
                    BlacklistedToken,
                    OutstandingToken,
                )

                for outstanding_token in OutstandingToken.objects.filter(user=user):
                    BlacklistedToken.objects.get_or_create(token=outstanding_token)
            user.save()
            snapshot = {"username": user.username, "email": user.email}
            log_admin_action(
                request,
                "user_update",
                target=user,
                details={
                    "changed": [key for key in data if key != "reason"],
                    "snapshot": snapshot,
                    "reason": str(data.get("reason", ""))[:1000],
                },
            )

        return Response(AdminUserSerializer(user).data)


class UserDeleteView(APIView):
    permission_classes = (IsPlatformAdmin,)

    def delete(self, request, pk):
        user = User.objects.get(pk=pk)
        if user == request.user or user.is_superuser:
            return Response(
                {"detail": "Cannot delete yourself or a superuser."}, status=400
            )
        if user.is_staff and not request.user.is_superuser:
            return Response({"detail": "Only superuser can delete admin."}, status=403)
        snapshot = {"username": user.username, "email": user.email}
        user.delete()
        log_admin_action(
            request, "user_delete", target=user, details={"snapshot": snapshot}
        )
        return Response(status=204)


class ForcePasswordResetView(APIView):
    permission_classes = (IsPlatformAdmin,)

    def post(self, request, pk):
        user = User.objects.get(pk=pk)
        try:
            from auth_app.emails import send_password_reset_email

            send_password_reset_email(user)
            log_admin_action(request, "force_password_reset", target=user)
            return Response({"email_sent": True})
        except Exception:
            logger.exception("force reset failed")
            return Response(
                {"detail": "Password reset email feature unavailable."}, status=501
            )


class AuditLogView(generics.ListAPIView):
    permission_classes = (IsPlatformAdmin,)
    serializer_class = AdminAuditLogSerializer
    pagination_class = StandardPagination
    queryset = AdminAuditLog.objects.all()

    def get_queryset(self):
        qs = AdminAuditLog.objects.select_related("actor").all()
        target_id = self.request.query_params.get("target_id")
        if target_id:
            qs = qs.filter(
                target_id=target_id,
                target_type=self.request.query_params.get("target_type", "User"),
            )
        target = self.request.query_params.get("target_user")
        if target:
            qs = qs.filter(target_type="User", target_id=target)
        actor = self.request.query_params.get("actor")
        if actor:
            qs = qs.filter(actor__id=actor)
        action = self.request.query_params.get("action")
        if action:
            qs = qs.filter(action=action)
        start = self.request.query_params.get("start")
        end = self.request.query_params.get("end")
        if start:
            qs = qs.filter(created_at__gte=start)
        if end:
            qs = qs.filter(created_at__lte=end)
        return qs.order_by("-created_at")


from auth_app.emails import send_recruiter_credentials
from django.db import transaction
from profiles.models import CEOProfile


class RecruiterListView(generics.ListCreateAPIView):
    permission_classes = (IsPlatformAdmin,)
    serializer_class = RecruiterSerializer
    pagination_class = StandardPagination

    def get_queryset(self):
        qs = User.objects.filter(role="CEO")
        search = self.request.query_params.get("search")
        if search:
            qs = qs.filter(
                Q(username__icontains=search)
                | Q(email__icontains=search)
                | Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
                | Q(ceoprofile__company_name__icontains=search)
            )
        is_active = self.request.query_params.get("is_active")
        if is_active is not None:
            qs = qs.filter(is_active=is_active.lower() == "true")
        return qs.select_related("ceoprofile")

    def create(self, request, *args, **kwargs):
        data = request.data
        email = (data.get("email") or "").lower()
        username = data.get("username") or email.split("@")[0]
        if User.objects.filter(email__iexact=email).exists():
            return Response({"email": ["Email already exists."]}, status=400)
        if User.objects.filter(username=username).exists():
            return Response({"username": ["Username already exists."]}, status=400)
        with transaction.atomic():
            import secrets

            password = secrets.token_urlsafe(12)
            user = User.objects.create_user(
                username=username,
                email=email,
                password=password,
                role="CEO",
                is_active=True,
                email_verification_status=User.EmailVerificationStatus.VERIFIED,
                email_verified_at=timezone.now(),
                first_name=data.get("first_name", ""),
                last_name=data.get("last_name", ""),
            )
            CEOProfile.objects.create(
                user=user,
                verified=True,
                company_name=data.get("company_name", ""),
                company_description=data.get("company_description", ""),
            )
        email_sent = True
        try:
            from auth_app.emails import send_recruiter_credentials

            send_recruiter_credentials(user, password)
        except Exception:
            logger.exception("Failed to send recruiter invitation")
            email_sent = False
        log_admin_action(
            request, "create_recruiter", target=user, details={"email": email}
        )
        return Response(
            {"user": RecruiterSerializer(user).data, "email_sent": email_sent},
            status=201,
        )


class ResendInvitationView(APIView):
    permission_classes = (IsPlatformAdmin,)

    def post(self, request, pk):
        user = User.objects.get(pk=pk)
        if user.role != "CEO" or user.has_usable_password():
            return Response(
                {"detail": "User is not an invited recruiter without a password."},
                status=400,
            )
        import secrets

        password = secrets.token_urlsafe(12)
        user.set_password(password)
        user.save(update_fields=["password"])
        try:
            send_recruiter_credentials(user, password)
            email_sent = True
        except Exception:
            logger.exception("Failed to resend invitation")
            email_sent = False
        log_admin_action(request, "resend_recruiter_invitation", target=user)
        return Response({"email_sent": email_sent})


class CEOCancelView(APIView):
    """Permanently remove a recruiter account that is still awaiting approval."""

    permission_classes = (IsPlatformAdmin,)

    def delete(self, request, pk):
        from django.shortcuts import get_object_or_404

        with transaction.atomic():
            user = get_object_or_404(User.objects.select_for_update(), pk=pk)
            if user.role != User.Role.CEO:
                return Response(
                    {"detail": "Only recruiter requests can be canceled."}, status=400
                )
            ceoprofile = getattr(user, "ceoprofile", None)
            if ceoprofile is None:
                return Response({"detail": "Recruiter profile not found."}, status=404)
            if user.is_active or ceoprofile.verified:
                return Response(
                    {"detail": "Approved recruiter accounts cannot be canceled here."},
                    status=409,
                )

            snapshot = {"username": user.username, "email": user.email}
            user.delete()
            log_admin_action(
                request,
                "cancel_recruiter_request",
                target=user,
                details={"snapshot": snapshot},
            )

        return Response(status=204)


from django.contrib.contenttypes.models import ContentType
from rest_framework import serializers as drf_serializers

from .models import Report


class ReportCreateSerializer(drf_serializers.Serializer):
    target_type = drf_serializers.CharField()
    target_id = drf_serializers.IntegerField()
    reason = drf_serializers.ChoiceField(choices=[c[0] for c in Report.REASON_CHOICES])
    description = drf_serializers.CharField(required=False, allow_blank=True)


class ReportCreateView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request):
        s = ReportCreateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        ct = ContentType.objects.get(model=s.validated_data["target_type"])
        obj = ct.get_object_for_this_type(pk=s.validated_data["target_id"])
        # prevent self-report
        if hasattr(obj, "user") and obj.user == request.user:
            return Response({"detail": "Cannot report your own content."}, status=400)
        if obj == request.user:
            return Response({"detail": "Cannot report yourself."}, status=400)
        if Report.objects.filter(
            reporter=request.user, content_type=ct, object_id=obj.pk, status="pending"
        ).exists():
            return Response(
                {"detail": "You already have an open report for this target."},
                status=400,
            )
        report = Report.objects.create(
            reporter=request.user,
            content_type=ct,
            object_id=obj.pk,
            reason=s.validated_data["reason"],
            description=s.validated_data.get("description", ""),
        )
        return Response({"id": report.id, "status": report.status}, status=201)


from profiles.models import Offer, Review


class ModerationReportListView(generics.ListAPIView):
    permission_classes = (IsPlatformAdmin,)
    pagination_class = StandardPagination

    def get_queryset(self):
        qs = Report.objects.select_related(
            "reporter", "content_type", "reviewed_by"
        ).all()
        statusf = self.request.query_params.get("status")
        if statusf:
            qs = qs.filter(status=statusf)
        reason = self.request.query_params.get("reason")
        if reason:
            qs = qs.filter(reason=reason)
        ttype = self.request.query_params.get("target_type")
        if ttype:
            qs = qs.filter(content_type__model=ttype)
        return qs.order_by("-status", "-created_at")  # pending first-ish


class ModerationReportDetailView(generics.RetrieveAPIView):
    permission_classes = (IsPlatformAdmin,)

    def get(self, request, pk):
        report = Report.objects.get(pk=pk)
        # snapshot
        try:
            obj = report.target
            snapshot = {"id": obj.pk, "type": report.content_type.model}
            if hasattr(obj, "title"):
                snapshot["title"] = obj.title
            if hasattr(obj, "content"):
                snapshot["text"] = obj.content
            if hasattr(obj, "user"):
                snapshot["author"] = str(obj.user)
        except (AttributeError, ObjectDoesNotExist):
            snapshot = {}
        earlier = (
            Report.objects.filter(
                content_type=report.content_type, object_id=report.object_id
            )
            .exclude(pk=report.pk)
            .count()
        )
        return Response(
            {
                "report": {
                    "id": report.id,
                    "reason": report.reason,
                    "status": report.status,
                    "description": report.description,
                    "reporter": str(report.reporter),
                    "created_at": report.created_at,
                },
                "snapshot": snapshot,
                "earlier_reports": earlier,
            }
        )


class ResolveReportView(APIView):
    permission_classes = (IsPlatformAdmin,)

    def post(self, request, pk):
        report = Report.objects.get(pk=pk)
        action = request.data.get("action")
        note = request.data.get("note", "")
        obj = report.target
        with transaction.atomic():
            if action == "dismiss":
                report.status = "dismissed"
            elif action == "hide_content":
                if hasattr(obj, "moderation_status"):
                    obj.moderation_status = "hidden"
                    obj.moderated_by = request.user
                    obj.moderated_at = timezone.now()
                    obj.moderation_reason = note
                    obj.save()
                report.status = "actioned"
            elif action == "remove_content":
                if hasattr(obj, "moderation_status"):
                    obj.moderation_status = "removed"
                    obj.moderated_by = request.user
                    obj.moderated_at = timezone.now()
                    obj.moderation_reason = note
                    obj.save()
                report.status = "actioned"
            elif action == "warn_user":
                user = getattr(obj, "user", None)
                if user:
                    try:
                        from django.conf import settings
                        from django.core.mail import send_mail

                        send_mail(
                            "Warning from NOVA",
                            "Your content was reported. Please review community guidelines.",
                            settings.DEFAULT_FROM_EMAIL,
                            [user.email],
                            fail_silently=True,
                        )
                    except Exception:
                        logger.exception("warn email failed")
                report.status = "actioned"
            elif action == "suspend_user":
                user = getattr(obj, "user", None) or (
                    obj if isinstance(obj, User) else None
                )
                if user:
                    if user == request.user or user.is_superuser:
                        return Response(
                            {"detail": "Cannot suspend yourself or a superuser."},
                            status=400,
                        )
                    user.is_active = False
                    user.save(update_fields=["is_active"])
                report.status = "actioned"
            else:
                return Response({"detail": "Invalid action."}, status=400)
            report.reviewed_by = request.user
            report.reviewed_at = timezone.now()
            report.moderator_note = note
            report.save()
            # close other pending reports on same target
            Report.objects.filter(
                content_type=report.content_type,
                object_id=report.object_id,
                status="pending",
            ).exclude(pk=report.pk).update(
                status="reviewed", reviewed_by=request.user, reviewed_at=timezone.now()
            )
            log_admin_action(
                request, "resolve_report", target=report, details={"action": action}
            )
        return Response({"detail": "Resolved."}, status=200)


class ModerationContentView(APIView):
    permission_classes = (IsPlatformAdmin,)

    def get(self, request):
        t = request.query_params.get("type")
        statusf = request.query_params.get("status")
        items = []
        models = []
        if t in (None, "experience"):
            models.append(("experience", Review))
        if t in (None, "offer"):
            models.append(("offer", Offer))
        for name, model in models:
            qs = model.objects.all()
            if statusf:
                qs = qs.filter(moderation_status=statusf)
            for obj in qs:
                items.append(
                    {
                        "type": name,
                        "id": obj.pk,
                        "moderation_status": obj.moderation_status,
                        "report_count": Report.objects.filter(
                            content_type=ContentType.objects.get_for_model(model),
                            object_id=obj.pk,
                        ).count(),
                    }
                )
        return Response({"results": items})


class SetContentStatusView(APIView):
    permission_classes = (IsPlatformAdmin,)

    def post(self, request, type, id):
        status_val = request.data.get("status")
        reason = request.data.get("reason", "")
        if type == "experience":
            model = Review
        elif type == "offer":
            model = Offer
        else:
            return Response({"detail": "Unknown type."}, status=400)
        obj = model.objects.get(pk=id)
        obj.moderation_status = status_val
        obj.moderated_by = request.user
        obj.moderated_at = timezone.now()
        obj.moderation_reason = reason
        obj.save()
        log_admin_action(
            request, "set_content_status", target=obj, details={"status": status_val}
        )
        return Response({"detail": "Updated."})


class InactiveCEOListView(generics.ListAPIView):
    """Recruiters who signed up but are still awaiting admin approval."""

    permission_classes = (IsPlatformAdmin,)
    serializer_class = RecruiterSerializer
    pagination_class = StandardPagination
    queryset = (
        User.objects.filter(role="CEO", is_active=False)
        .select_related("ceoprofile")
        .order_by("date_joined", "pk")
    )


class CEOApproveView(APIView):
    """Approve a self-registered recruiter: activate the account and email them."""

    permission_classes = (IsPlatformAdmin,)

    def post(self, request, pk):
        from django.shortcuts import get_object_or_404

        user = get_object_or_404(User, pk=pk)
        if user.role != "CEO":
            return Response(
                {"detail": "Only recruiter accounts can be approved."}, status=400
            )
        ceoprofile = getattr(user, "ceoprofile", None)
        if ceoprofile is None:
            return Response({"detail": "Recruiter profile not found."}, status=404)
        if ceoprofile.verified or user.is_active:
            return Response({"detail": "Recruiter is already approved."}, status=400)

        with transaction.atomic():
            user.is_active = True
            user.email_verification_status = User.EmailVerificationStatus.VERIFIED
            user.email_verified_at = timezone.now()
            user.save(
                update_fields=[
                    "is_active",
                    "email_verification_status",
                    "email_verified_at",
                ]
            )
            ceoprofile.verified = True
            ceoprofile.save(update_fields=["verified"])

        email_sent = True
        try:
            from django.conf import settings
            from django.core.mail import send_mail

            send_mail(
                subject="Your recruiter account has been approved",
                message=(
                    f"Hello {user.first_name or user.username},\n\n"
                    "Your recruiter account has been approved. You can now sign in "
                    f"with your username '{user.username}' and the password you chose "
                    "during registration."
                ),
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=False,
            )
        except Exception:
            logger.exception("Failed to send recruiter approval email")
            email_sent = False

        log_admin_action(
            request, "approve_recruiter", target=user, details={"email": user.email}
        )
        return Response(
            {"email_sent": email_sent, "user": RecruiterSerializer(user).data}
        )
