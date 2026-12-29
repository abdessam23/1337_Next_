from django.core.validators import FileExtensionValidator
from rest_framework import serializers

from .models import (
    Application,
    ApplicationNotification,
    ApplicationStatus,
    CEOProfile,
    Offer,
    Report,
    Review,
    StudentProfile,
)


class StudentProfileSerializer(serializers.ModelSerializer):
    skills = serializers.StringRelatedField(many=True, read_only=True)
    manual_skills = serializers.StringRelatedField(many=True, read_only=True)
    cv_file = serializers.FileField(
        required=False, validators=[FileExtensionValidator(allowed_extensions=["pdf"])]
    )

    class Meta:
        model = StudentProfile
        fields = (
            "id",
            "user",
            "cv_file",
            "profile_details",
            "cv_embedding",
            "skills",
            "manual_skills",
        )
        read_only_fields = ("id", "user", "cv_embedding", "skills", "manual_skills")

    def validate_cv_file(self, value):
        # 1. File size validation (maximum 5 MB)
        max_size = 5 * 1024 * 1024
        if value.size > max_size:
            raise serializers.ValidationError("CV file size cannot exceed 5 MB.")
        # 2. MIME content-type check
        if getattr(value, "content_type", None) != "application/pdf":
            raise serializers.ValidationError(
                "Invalid file type. Only PDF documents are allowed."
            )
        # 3. PDF signature validation , verifies the file is genuinely a PDF, not a renamed file
        try:
            value.seek(0)
            file_header = value.read(1024)
        finally:
            value.seek(0)
        if b"%PDF-" not in file_header:
            raise serializers.ValidationError(
                "The uploaded file is corrupted or not a valid PDF."
            )
        return value


class StudentProfileEmbeddingSerializer(serializers.ModelSerializer):
    """Used by the AI/backend system to update the CV embedding.

    Students cannot reach this serializer; it is only exposed through an
    admin-protected endpoint.
    """

    class Meta:
        model = StudentProfile
        fields = ("id", "cv_embedding")
        read_only_fields = ("id",)


class CEOProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = CEOProfile
        fields = ("id", "user", "company_name", "company_description", "verified")
        read_only_fields = ("id", "user", "verified")


class ReviewSerializer(serializers.ModelSerializer):
    is_owner = serializers.SerializerMethodField()

    def get_is_owner(self, obj):
        request = self.context.get("request")
        return bool(
            request
            and request.user.is_authenticated
            and obj.student.user_id == request.user.pk
        )

    author = serializers.SerializerMethodField()
    author_avatar = serializers.SerializerMethodField()
    is_anonymous = serializers.BooleanField(required=False, default=False)
    tags = serializers.SerializerMethodField()
    comments = serializers.SerializerMethodField()

    class Meta:
        model = Review
        fields = (
            "id",
            "title",
            "content",
            "company",
            "is_anonymous",
            "author",
            "author_avatar",
            "is_owner",
            "tags",
            "comments",
            "created_at",
        )
        read_only_fields = ("id", "author", "tags", "comments", "created_at")

    def get_author(self, obj):
        if obj.is_anonymous:
            return "Anonymous student"
        return f"{obj.student.user.username} · student"

    def get_author_avatar(self, obj):
        if obj.is_anonymous or not obj.student.user.profile_picture:
            return None
        return f"/api/profiles/experiences/{obj.pk}/avatar/"

    def get_tags(self, obj):
        return []

    def get_comments(self, obj):
        return []


class OfferSerializer(serializers.ModelSerializer):
    company = serializers.CharField(source="ceo.company_name", read_only=True)

    class Meta:
        model = Offer
        fields = (
            "id",
            "title",
            "location",
            "description",
            "deadline",
            "status",
            "company",
            "created_at",
        )
        read_only_fields = ("id", "company", "created_at")


class CEOApplicationSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source="student.user.username", read_only=True)

    student_details = serializers.CharField(
        source="student.profile_details", read_only=True
    )

    student_has_cv = serializers.BooleanField(source="student.cv_file", read_only=True)

    student_skills = serializers.StringRelatedField(
        source="student.skills", many=True, read_only=True
    )

    offer_title = serializers.CharField(source="offer.title", read_only=True)

    company_name = serializers.CharField(
        source="offer.ceo.company_name", read_only=True
    )

    # This serializer is for the CEO dashboard. It gives RH the information needed to review a candidate.
    class Meta:
        model = Application
        fields = (
            "id",
            "offer",
            "offer_title",
            "company_name",
            "student",
            "student_name",
            "student_details",
            "student_has_cv",
            "student_skills",
            "introduction",
            "decision",
            "internal_reason",
            "applied_at",
            "updated_at",
        )
        read_only_fields = fields


# The second serializer is responsible for updating decisions.


class ApplicationDecisionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Application
        fields = (
            "decision",
            "internal_reason",
        )

    def validate_decision(self, value):
        allowed = [
            ApplicationStatus.IN_PROGRESS,
            ApplicationStatus.ACCEPTED,
            ApplicationStatus.REJECTED,
        ]

        if value not in allowed:
            raise serializers.ValidationError("Invalid application decision.")
        return value


class ApplicationNotificationSerializer(serializers.ModelSerializer):
    offer_title = serializers.CharField(
        source="application.offer.title",
        read_only=True,
    )

    class Meta:
        model = ApplicationNotification
        fields = (
            "id",
            "offer_title",
            "message",
            "contact_email",
            "created_at",
            "is_read",
        )
        read_only_fields = fields


class ReportSerializer(serializers.ModelSerializer):
    review = serializers.PrimaryKeyRelatedField(
        queryset=Review.objects.all(), required=False, allow_null=True
    )

    offer = serializers.PrimaryKeyRelatedField(
        queryset=Offer.objects.all(), required=False, allow_null=True
    )

    class Meta:
        model = Report
        fields = (
            "id",
            "reporter",
            "reported_user",
            "reported_item",
            "review",
            "offer",
            "message",
            "status",
            "created_at",
        )
        read_only_fields = (
            "id",
            "reporter",
            "reported_user",
            "status",
            "created_at",
        )

    def validate(self, attrs):
        reported_item = attrs.get("reported_item")
        review = attrs.get("review")
        offer = attrs.get("offer")

        # A report about a review must contain a review
        if reported_item == "STUDENT_REVIEW":
            if not review:
                raise serializers.ValidationError(
                    {"review": "You must specify the review being reported."}
                )
            if offer:
                raise serializers.ValidationError(
                    {"offer": "A review report cannot contain an offer."}
                )

        # A report about an offer must contain an offer
        elif reported_item == "INTERNSHIP_OFFER":
            if not offer:
                raise serializers.ValidationError(
                    {"offer": "You must specify the offer being reported."}
                )
            if review:
                raise serializers.ValidationError(
                    {"review": "An offer report cannot contain a review."}
                )

        # Website reports must not point to a review or offer
        elif reported_item in ("WEBSITE_ISSUE", "OTHER_CONTENT") and (
            review or offer
        ):
            raise serializers.ValidationError(
                "Website reports cannot be linked to a review or offer."
            )

        return attrs

    def create(self, validated_data):
        review = validated_data.get("review")
        offer = validated_data.get("offer")

        # Identify the owner of the reported content
        if review:
            reported_user = review.student.user

        elif offer:
            reported_user = offer.ceo.user

        else:
            reported_user = None

        return Report.objects.create(
            reporter=self.context["request"].user,
            reported_user=reported_user,
            **validated_data,
        )


class AdminReportSerializer(ReportSerializer):
    reporter_name = serializers.CharField(source="reporter.username", read_only=True)
    reported_user_name = serializers.CharField(
        source="reported_user.username", read_only=True, default=None
    )
    reported_content = serializers.SerializerMethodField()
    content_status = serializers.SerializerMethodField()

    class Meta(ReportSerializer.Meta):
        fields = (
            *ReportSerializer.Meta.fields,
            "reporter_name",
            "reported_user_name",
            "reported_content",
            "content_status",
        )

    def get_reported_content(self, obj):
        if obj.review:
            return {
                "title": obj.review.title,
                "company": obj.review.company,
                "text": obj.review.content,
                "author": obj.review.student.user.username,
            }
        if obj.offer:
            return {
                "title": obj.offer.title,
                "location": obj.offer.location,
                "text": obj.offer.description,
                "author": obj.offer.ceo.user.username,
            }
        return None

    def get_content_status(self, obj):
        content = obj.review or obj.offer
        return content.moderation_status if content else None
