from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = UserAdmin.list_display + ("email_verification_status", "role")
    list_filter = UserAdmin.list_filter + ("email_verification_status", "role")
    list_editable = ("email_verification_status",)

    fieldsets = UserAdmin.fieldsets + (
        (
            "Verification",
            {"fields": ("email_verification_status", "email_verified_at")},
        ),
        ("Role", {"fields": ("role",)}),
        ("Profile", {"fields": ("profile_picture",)}),
    )

    add_fieldsets = UserAdmin.add_fieldsets + (("Role", {"fields": ("role",)}),)
