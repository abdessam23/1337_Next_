from typing import ClassVar

from django.core.exceptions import ValidationError
from django.db import models


class ModerationMixin(models.Model):
    MODERATION_VISIBLE = "visible"
    MODERATION_HIDDEN = "hidden"
    MODERATION_REMOVED = "removed"
    MODERATION_CHOICES: ClassVar[list[tuple[str, str]]] = [
        (MODERATION_VISIBLE, "Visible"),
        (MODERATION_HIDDEN, "Hidden"),
        (MODERATION_REMOVED, "Removed"),
    ]
    moderation_status = models.CharField(
        max_length=16, choices=MODERATION_CHOICES, default=MODERATION_VISIBLE
    )
    moderated_by = models.ForeignKey(
        "auth_app.User",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    moderated_at = models.DateTimeField(null=True, blank=True)
    moderation_reason = models.CharField(max_length=255, blank=True)

    class Meta:
        abstract = True


from auth_app.models import User

# Create your models here.


class StudentProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE)
    cv_file = models.FileField(
        upload_to="cvs/",
        blank=True,
    )
    cv_embedding = models.JSONField(
        null=True,
        blank=True,
        help_text="Vector embedding of the student's CV, set by the AI processing system.",
    )
    profile_details = models.TextField(blank=True)
    skills = models.ManyToManyField("Skill", blank=True, related_name="students")
    interested_offers = models.ManyToManyField(
        "Offer", related_name="interested_students", blank=True
    )
    dismissed_offers = models.ManyToManyField(
        "Offer",
        related_name="dismissed_by_students",
        blank=True,
    )
    # <<<<<<< HEAD
    #     manual_skills = models.ManyToManyField("Skill", blank=True, related_name="manual_students")

    #     @property
    #     def skill_names(self):
    #         # Provenance belongs to this student's relation, not the shared Skill.
    #         names = {}
    #         for skill in [*self.skills.all(), *self.manual_skills.all()]:
    #             names.setdefault(skill.name.casefold(), skill.name)
    #         return sorted(names.values(), key=str.casefold)
    # =======
    manual_skills = models.ManyToManyField(
        "Skill", blank=True, related_name="manual_students"
    )

    # >>>>>>> test-full-pipeline
    def clean(self):
        if self.user_id and self.user.role != User.Role.STUDENT:
            raise ValidationError(
                {"user": "Only student users can have a student profile."}
            )

    def __str__(self):
        return self.user.username


class CEOProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE)
    company_name = models.CharField(max_length=150)
    company_description = models.TextField(blank=True)
    verified = models.BooleanField(default=False)

    def clean(self):
        if self.user_id and self.user.role != User.Role.CEO:
            raise ValidationError({"user": "Only CEO users can have a CEO profile."})

    def __str__(self):
        return self.company_name


class Review(ModerationMixin, models.Model):
    student = models.ForeignKey(
        StudentProfile, on_delete=models.CASCADE, related_name="reviews"
    )
    title = models.CharField(max_length=120)
    content = models.TextField(max_length=4000)
    company = models.CharField(max_length=80)
    is_anonymous = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    embeding = models.JSONField(
        null=True,
        blank=True,
        help_text="Vector embedding of the review, set by the AI processing system.",
    )

    class Meta:
        ordering: ClassVar[list[str]] = ["-created_at"]

    def __str__(self):
        return self.title


class Skill(models.Model):
    name = models.CharField(max_length=100, unique=True)
    extractedByAI = models.BooleanField(default=False)

    def __str__(self):
        return self.name


class OfferStatus(models.TextChoices):
    PUBLISHED = "PUBLISHED", "published"
    DRAFT = "DRAFT", "draft"
    CANCEL = "CANCEL", "cancel"


class Offer(ModerationMixin, models.Model):
    ceo = models.ForeignKey(
        CEOProfile, on_delete=models.CASCADE, related_name="job_offers"
    )
    title = models.CharField(max_length=150)
    location = models.CharField(max_length=150, default="Not Specified")
    description = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    # interested = models.BooleanField(default=True)
    deadline = models.DateField(blank=True, null=True)
    status = models.CharField(
        max_length=20, choices=OfferStatus.choices, default=OfferStatus.DRAFT
    )
    offer_embedding = models.JSONField(
        null=True,
        blank=True,
        help_text="Vector embedding of the offer, set by the AI processing system.",
    )

    def __str__(self):
        return self.title


class OfferInteraction(models.Model):
    class Action(models.TextChoices):
        VIEW = "view", "View"
        SAVE = "save", "Save"
        APPLY = "apply", "Apply"

    ACTION_WEIGHTS: ClassVar[dict] = {
        Action.VIEW: 1.0,
        Action.SAVE: 3.0,
        Action.APPLY: 5.0,
    }

    student = models.ForeignKey(
        StudentProfile,
        on_delete=models.CASCADE,
        related_name="offer_interactions",
    )
    offer = models.ForeignKey(
        Offer,
        on_delete=models.CASCADE,
        related_name="interactions",
    )
    action = models.CharField(max_length=5, choices=Action.choices)
    created_at = models.DateTimeField(auto_now_add=True)


class ApplicationStatus(models.TextChoices):
    IN_PROGRESS = "IN_PROGRESS", "In progress"
    ACCEPTED = "ACCEPTED", "Accepted"
    REJECTED = "REJECTED", "Rejected"


class Application(models.Model):
    offer = models.ForeignKey(
        Offer, on_delete=models.CASCADE, related_name="applications"
    )

    student = models.ForeignKey(
        StudentProfile, on_delete=models.CASCADE, related_name="applications"
    )

    introduction = models.TextField(blank=True)

    decision = models.CharField(
        max_length=20,
        choices=ApplicationStatus.choices,
        default=ApplicationStatus.IN_PROGRESS,
    )

    internal_reason = models.TextField(blank=True)

    applied_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering: ClassVar[list[str]] = ["-applied_at"]
        constraints: ClassVar[list[models.UniqueConstraint]] = [
            models.UniqueConstraint(
                fields=["student", "offer"], name="unique_student_offer_application"
            )
        ]

    def __str__(self):
        return f"{self.student} - {self.offer.title}"


class ApplicationNotification(models.Model):
    student = models.ForeignKey(
        StudentProfile,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    application = models.ForeignKey(
        Application,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    message = models.TextField()
    contact_email = models.EmailField()
    created_at = models.DateTimeField(auto_now_add=True)
    is_read = models.BooleanField(default=False)

    class Meta:
        ordering: ClassVar[list[str]] = ["-created_at"]

    def __str__(self):
        return f"Notification for {self.student} about {self.application}"


class ReportStatus(models.TextChoices):
    PENDING = "PENDING", "Pending"
    RESOLVED = "RESOLVED", "Resolved"
    DISMISSED = "DISMISSED", "Dismissed"


class ReportedItem(models.TextChoices):
    WEBSITE_ISSUE = "WEBSITE_ISSUE", "Website Issue"
    STUDENT_REVIEW = "STUDENT_REVIEW", "Student Review/Experience"
    OTHER_CONTENT = "OTHER_CONTENT", "Other Content"
    INTERNSHIP_OFFER = "INTERNSHIP_OFFER", "Internship Offer"


class Report(models.Model):
    reporter = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="submitted_reports"
    )

    reported_user = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="received_reports",
    )

    review = models.ForeignKey(
        Review, on_delete=models.SET_NULL, null=True, blank=True, related_name="reports"
    )

    offer = models.ForeignKey(
        Offer, on_delete=models.SET_NULL, null=True, blank=True, related_name="reports"
    )

    status = models.CharField(
        max_length=20, choices=ReportStatus.choices, default=ReportStatus.PENDING
    )

    reported_item = models.CharField(
        max_length=20,
        choices=ReportedItem.choices,
    )

    message = models.TextField()

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Report #{self.id} - {self.reported_item}"


# reporter → who submitted the report.


# reported_user → who owns the reported post, or NULL for website issues.


# review → the exact review reported, or NULL.


# offer → the exact offer reported, or NULL.


# reported_item → tells you whether it is a Review, Offer, website issue, or Other.


# message → the reporter's explanation.


# status → Pending, Resolved, or Dismissed.
