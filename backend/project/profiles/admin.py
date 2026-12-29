from django.contrib import admin

from .models import CEOProfile, Offer, Review, Skill, StudentProfile


@admin.register(StudentProfile)
class StudentProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "cv_file")
    search_fields = ("user__username", "user__email", "profile_details")


@admin.register(CEOProfile)
class CEOProfileAdmin(admin.ModelAdmin):
    list_display = ("company_name", "user", "verified")
    search_fields = ("company_name", "user__username", "user__email")


@admin.register(Skill)
class SkillAdmin(admin.ModelAdmin):
    list_display = ("name",)
    search_fields = ("name",)


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "student",
        "company",
        "is_anonymous",
        "created_at",
    )
    list_filter = ("is_anonymous",)
    search_fields = (
        "title",
        "company",
        "content",
        "student__user__username",
    )


@admin.register(Offer)
class OfferAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "ceo",
        "created_at",
        "location",
        "status",
        "deadline",
    )
    list_filter = (
        "created_at",
        "status",
    )
    search_fields = (
        "title",
        "description",
        "ceo__company_name",
        "ceo__user__username",
    )
