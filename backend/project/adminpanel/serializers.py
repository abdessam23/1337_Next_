from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import AdminAuditLog

User = get_user_model()


class AdminUserSerializer(serializers.ModelSerializer):
    role = serializers.SerializerMethodField()
    is_staff = serializers.BooleanField(read_only=True)
    is_superuser = serializers.BooleanField(read_only=True)

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "role",
            "is_active",
            "email_verification_status",
            "is_staff",
            "is_superuser",
            "date_joined",
            "last_login",
        )

    def get_role(self, obj):
        if obj.is_staff or obj.is_superuser:
            return "ADMIN"
        return obj.role


class AdminAuditLogSerializer(serializers.ModelSerializer):
    actor = serializers.StringRelatedField()

    class Meta:
        model = AdminAuditLog
        fields = (
            "id",
            "actor",
            "action",
            "target_type",
            "target_id",
            "details",
            "ip_address",
            "created_at",
        )


class RecruiterSerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(
        source="ceoprofile.company_name", read_only=True
    )
    company_description = serializers.CharField(
        source="ceoprofile.company_description", read_only=True
    )
    verified = serializers.BooleanField(source="ceoprofile.verified", read_only=True)
    has_set_password = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "is_active",
            "email_verification_status",
            "verified",
            "company_name",
            "company_description",
            "has_set_password",
            "date_joined",
        )

    def get_has_set_password(self, obj):
        return obj.has_usable_password()
