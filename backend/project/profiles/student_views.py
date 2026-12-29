"""Student-owned applications and authenticated access to private CV files."""

from typing import ClassVar

from django.db import transaction
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.permissions import BasePermission
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    Application,
    Offer,
    OfferInteraction,
    OfferStatus,
    Skill,
    StudentProfile,
)
from .permissions import IsStudent
from .serializers import StudentProfileSerializer


class SkillInputSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=100)

    def validate_name(self, value):
        return " ".join(value.split())


class StudentSkillsView(APIView):
    permission_classes: ClassVar[list[type[BasePermission]]] = [IsStudent]

    def post(self, request):
        body = SkillInputSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        with transaction.atomic():
            student = get_object_or_404(
                StudentProfile.objects.select_for_update(), user=request.user
            )
            name = body.validated_data["name"]
            skill = Skill.objects.filter(name__iexact=name).order_by("pk").first()
            if skill is None:
                skill, _ = Skill.objects.get_or_create(name=name)
            student.skills.add(skill)
            student.manual_skills.add(skill)
        return Response(
            StudentProfileSerializer(student, context={"request": request}).data
        )


class StudentApplicationSerializer(serializers.ModelSerializer):
    offer_title = serializers.CharField(source="offer.title", read_only=True)
    company_name = serializers.CharField(
        source="offer.ceo.company_name", read_only=True
    )
    location = serializers.CharField(source="offer.location", read_only=True)

    class Meta:
        model = Application
        fields = (
            "id",
            "offer",
            "offer_title",
            "company_name",
            "location",
            "introduction",
            "decision",
            "applied_at",
            "updated_at",
        )
        read_only_fields = fields


class ApplicationInputSerializer(serializers.Serializer):
    offer = serializers.IntegerField(min_value=1)
    introduction = serializers.CharField(
        max_length=2000, required=False, allow_blank=True, default=""
    )


class StudentApplicationsView(APIView):
    permission_classes: ClassVar[list[type[BasePermission]]] = [IsStudent]

    def get(self, request):
        applications = Application.objects.filter(
            student__user=request.user
        ).select_related("offer__ceo")
        return Response(StudentApplicationSerializer(applications, many=True).data)

    def post(self, request):
        body = ApplicationInputSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        with transaction.atomic():
            # Serialize submissions for this student; the database also enforces uniqueness.
            student = get_object_or_404(
                StudentProfile.objects.select_for_update(), user=request.user
            )
            offer = get_object_or_404(
                Offer.objects.select_for_update().select_related("ceo"),
                pk=body.validated_data["offer"],
            )
            existing = Application.objects.filter(student=student, offer=offer).first()
            if existing:
                return Response(
                    {
                        "code": "already_applied",
                        "detail": "You have already applied to this offer.",
                        "application": StudentApplicationSerializer(existing).data,
                    },
                    status=409,
                )
            if (
                offer.status != OfferStatus.PUBLISHED
                or offer.moderation_status != Offer.MODERATION_VISIBLE
                or (offer.deadline and offer.deadline < timezone.localdate())
            ):
                return Response(
                    {
                        "code": "offer_unavailable",
                        "detail": "This offer is no longer accepting applications.",
                    },
                    status=400,
                )
            if not student.cv_file or not student.cv_file.storage.exists(
                student.cv_file.name
            ):
                return Response(
                    {"code": "cv_required", "detail": "Upload a CV before applying."},
                    status=400,
                )
            application = Application.objects.create(
                student=student,
                offer=offer,
                introduction=body.validated_data["introduction"],
            )
            OfferInteraction.objects.get_or_create(
                student=student,
                offer=offer,
                action=OfferInteraction.Action.APPLY,
            )
        return Response(StudentApplicationSerializer(application).data, status=201)


class StudentCVView(APIView):
    permission_classes: ClassVar[list[type[BasePermission]]] = [IsStudent]

    def get(self, request):
        student = get_object_or_404(StudentProfile, user=request.user)
        if not student.cv_file:
            return Response({"detail": "No CV uploaded yet."}, status=404)
        try:
            stream = student.cv_file.open("rb")
        except FileNotFoundError:
            return Response(
                {"detail": "CV file not found. Please upload it again."}, status=404
            )
        response = FileResponse(
            stream,
            content_type="application/pdf",
            as_attachment=True,
            filename=student.cv_file.name.rsplit("/", 1)[-1],
        )
        response["Cache-Control"] = "private, no-store"
        return response

    def delete(self, request):
        student = get_object_or_404(StudentProfile, user=request.user)
        name, storage = student.cv_file.name, student.cv_file.storage
        with transaction.atomic():
            student.cv_file = ""
            student.cv_embedding = None
            student.save(update_fields=["cv_file", "cv_embedding"])
            student.skills.remove(
                *student.skills.filter(extractedByAI=True).exclude(
                    pk__in=student.manual_skills.values("pk")
                )
            )
            if name:
                transaction.on_commit(lambda: storage.delete(name))
        return Response(status=204)
