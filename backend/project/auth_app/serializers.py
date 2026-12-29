import logging
import smtplib
from pathlib import Path
from typing import ClassVar

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from profiles.models import CEOProfile, StudentProfile
from rest_framework import serializers

from .emails import send_verification_email

logger = logging.getLogger(__name__)

ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
ALLOWED_EXT = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
MAX_SIZE = 2 * 1024 * 1024  # 2 MB

User = get_user_model()


class RegisterSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(validators=[])
    password = serializers.CharField(write_only=True)
    role = serializers.ChoiceField(
        choices=["STUDENT", "CEO"], default="STUDENT", write_only=True
    )
    company_name = serializers.CharField(
        required=False, allow_blank=True, max_length=150
    )
    company_description = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = User
        fields = (
            "username",
            "email",
            "password",
            "role",
            "company_name",
            "company_description",
        )

    def validate_email(self, value):
        existing = User.objects.filter(email__iexact=value).first()
        if existing is not None:
            if (
                existing.email_verification_status
                == User.EmailVerificationStatus.PENDING
            ):
                # Same email, still pending: re-send the verification email instead of erroring.
                self._resend_existing = existing
            elif (
                existing.email_verification_status
                == User.EmailVerificationStatus.VERIFIED
            ):
                raise serializers.ValidationError(
                    "A user with that email already exists."
                )
            else:
                raise serializers.ValidationError("This email cannot be used.")
        return value

    def create(self, validated_data):
        resend_existing = getattr(self, "_resend_existing", None)
        if resend_existing is not None:
            user = resend_existing
            if user.role != User.Role.CEO:
                try:
                    send_verification_email(user)
                except (smtplib.SMTPException, OSError):
                    logger.exception(
                        "Failed to send verification email to %s", user.email
                    )
            return user
        role = validated_data.get("role", "STUDENT")
        with transaction.atomic():
            try:
                validate_password(validated_data["password"])
            except DjangoValidationError as e:
                raise serializers.ValidationError({"password": e.messages})
            # All new registrations start inactive and pending email confirmation.
            if role == "CEO":
                # CEO accounts require admin approval
                if not validated_data.get("company_name"):
                    raise serializers.ValidationError(
                        {
                            "company_name": "Company name is required for recruiter accounts."
                        }
                    )
                user = User.objects.create_user(
                    username=validated_data["username"],
                    email=validated_data["email"],
                    password=validated_data["password"],
                    role=User.Role.CEO,
                    is_active=False,
                    email_verification_status=User.EmailVerificationStatus.PENDING,
                )
                CEOProfile.objects.create(
                    user=user,
                    company_name=validated_data.get("company_name", ""),
                    company_description=validated_data.get("company_description", ""),
                )
            else:
                user = User.objects.create_user(
                    username=validated_data["username"],
                    email=validated_data["email"],
                    password=validated_data["password"],
                    role=User.Role.STUDENT,
                    is_active=False,
                    email_verification_status=User.EmailVerificationStatus.PENDING,
                )
                StudentProfile.objects.create(user=user)
        return user


class UserSerializer(serializers.ModelSerializer):
    role = serializers.SerializerMethodField()
    is_staff = serializers.BooleanField(read_only=True)
    is_superuser = serializers.BooleanField(read_only=True)

    def get_role(self, obj):
        if obj.is_staff or obj.is_superuser:
            return "ADMIN"
        return obj.role

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "role",
            "email_verification_status",
            "is_staff",
            "is_superuser",
            "profile_picture",
        )


from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .rate_limits import (
    block_login,
    clear_login_failures,
    is_login_blocked,
    is_post_reset,
    login_block_retry_after,
    register_login_failure,
)


class AvatarSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("profile_picture",)
        extra_kwargs: ClassVar[dict] = {"profile_picture": {"required": True}}

    def validate_profile_picture(self, image):
        if image.size > MAX_SIZE:
            raise serializers.ValidationError("Image must be 2 MB or smaller.")
        ext = Path(image.name).suffix.lower()
        if ext not in ALLOWED_EXT:
            raise serializers.ValidationError(
                "Only JPG, JPEG, PNG, WEBP or GIF images are allowed."
            )
        if getattr(image, "content_type", "") not in ALLOWED_TYPES:
            raise serializers.ValidationError("Unsupported image type.")
        # Real check: let Pillow verify the bytes are an actual image
        from PIL import Image

        try:
            Image.open(image).verify()
        except (OSError, SyntaxError, Image.DecompressionBombError):
            raise serializers.ValidationError("Upload a valid image file.")
        return image


class UserUpdateSerializer(serializers.ModelSerializer):
    current_password = serializers.CharField(write_only=True, required=False)
    new_password = serializers.CharField(write_only=True, required=False)

    class Meta:
        model = User
        fields = ("username", "email", "current_password", "new_password")
        extra_kwargs: ClassVar[dict] = {
            "username": {"required": False},
            "email": {"required": False},
        }

    def validate_username(self, value):
        if (
            User.objects.exclude(pk=self.instance.pk)
            .filter(username__iexact=value)
            .exists()
        ):
            raise serializers.ValidationError(
                "A user with that username already exists."
            )
        return value

    def validate_email(self, value):
        if (
            User.objects.exclude(pk=self.instance.pk)
            .filter(email__iexact=value)
            .exists()
        ):
            raise serializers.ValidationError("A user with that email already exists.")
        return value

    def validate(self, attrs):
        current_password = attrs.get("current_password")
        new_password = attrs.get("new_password")

        if new_password and not current_password:
            raise serializers.ValidationError(
                {
                    "current_password": "Current password is required to set a new password."
                }
            )

        if current_password and not self.instance.check_password(current_password):
            raise serializers.ValidationError(
                {"current_password": "Current password is incorrect."}
            )

        if new_password:
            try:
                validate_password(new_password, self.instance)
            except DjangoValidationError as e:
                raise serializers.ValidationError({"new_password": e.messages})

        return attrs

    def update(self, instance, validated_data):
        validated_data.pop("current_password", None)
        new_password = validated_data.pop("new_password", None)

        for attr, value in validated_data.items():
            setattr(instance, attr, value)

        if new_password:
            instance.set_password(new_password)

        instance.save()
        return instance


class EmailVerifiedTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        username = attrs.get(self.username_field)
        request = self.context.get("request")

        # A wrong login after a password-reset request blocks for 10 minutes.
        if is_login_blocked(request, username):
            retry_after = login_block_retry_after(request, username)
            raise PermissionDenied(
                {
                    "code": "login_blocked",
                    "detail": (
                        "Too many failed login attempts. Please wait "
                        f"{max(retry_after // 60, 1)} minute(s) before trying again."
                    ),
                    "retry_after": retry_after,
                }
            )

        try:
            user = User.objects.get(**{self.username_field: username})
            if not user.is_active:
                raise PermissionDenied(
                    {
                        "code": "account_suspended",
                        "detail": "Your account has been suspended. If you think this was a mistake, please contact our support team and we'll review your case.",
                    }
                )
        except User.DoesNotExist:
            pass
        try:
            data = super().validate(attrs)
        except AuthenticationFailed:
            if is_post_reset(request, username):
                block_login(request, username)
                retry_after = login_block_retry_after(request, username)
                raise PermissionDenied(
                    {
                        "code": "login_blocked",
                        "detail": (
                            "Too many failed login attempts. Please wait "
                            f"{max(retry_after // 60, 1)} minute(s) before trying again."
                        ),
                        "retry_after": retry_after,
                    }
                )
            failures = register_login_failure(request, username)
            if failures >= 3:
                raise PermissionDenied(
                    {
                        "code": "too_many_failed_logins",
                        "detail": "Too many failed login attempts. Please reset your password.",
                        "redirect": "/forgot-password",
                    }
                )
            raise
        clear_login_failures(request, username)
        user = self.user
        # DISABLED: email verification required for login. Uncomment to re-enable.
        # if user.email_verification_status != User.EmailVerificationStatus.VERIFIED and not user.is_staff and not user.is_superuser:
        #     raise PermissionDenied({"code": "email_not_verified", "detail": "Please check your email to activate your account."})
        if not user.is_active:
            raise PermissionDenied(
                {
                    "code": "account_suspended",
                    "detail": "Your account has been suspended. If you think this was a mistake, please contact our support team and we'll review your case.",
                }
            )
        return data
