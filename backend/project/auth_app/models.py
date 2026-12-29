from django.contrib.auth.models import AbstractUser
from django.contrib.auth.models import UserManager as DjangoUserManager
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone


class UserManager(DjangoUserManager):
    def create_superuser(self, username, email=None, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_active", True)
        # Accounts created by createsuperuser are pre-verified and active.
        extra_fields.setdefault(
            "email_verification_status", User.EmailVerificationStatus.VERIFIED
        )
        extra_fields.setdefault("email_verified_at", timezone.now())
        return self.create_user(username, email, password, **extra_fields)


class User(AbstractUser):
    email = models.EmailField(
        unique=True,
        verbose_name="email address",
    )

    class Role(models.TextChoices):
        ADMIN = "ADMIN", "Admin"
        STUDENT = "STUDENT", "Student"
        CEO = "CEO", "CEO"

    class EmailVerificationStatus(models.TextChoices):
        PENDING = "pending", "Pending"
        VERIFIED = "verified", "Verified"
        REJECTED = "rejected", "Rejected"

    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.STUDENT,
    )

    # Using the 42 ID as the external identity is safer than relying only on email or username.
    forty_two_id = models.PositiveIntegerField(
        unique=True,
        null=True,
        blank=True,
    )

    is_email_verified = models.BooleanField(default=False)

    email_verification_status = models.CharField(
        max_length=20,
        choices=EmailVerificationStatus.choices,
        default=EmailVerificationStatus.PENDING,
    )
    email_verified_at = models.DateTimeField(null=True, blank=True)

    objects = UserManager()

    def validate_avatar_size(image):
        if image.size > 2 * 1024 * 1024:
            raise ValidationError("Image must be 2 MB or smaller.")

    profile_picture = models.ImageField(
        upload_to="avatars/", blank=True, null=True, validators=[validate_avatar_size]
    )
