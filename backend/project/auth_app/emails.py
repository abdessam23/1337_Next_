import logging

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string

logger = logging.getLogger(__name__)


def send_welcome_email(user):
    platform_name = "Transcendence"
    user_name = getattr(user, "username", None) or getattr(user, "email", "")
    context = {"platform_name": platform_name, "user_name": user_name}
    text_body = render_to_string("emails/welcome.txt", context)
    html_body = render_to_string("emails/welcome.html", context)
    email = EmailMultiAlternatives(
        subject=f"Welcome to {platform_name}",
        body=text_body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[user.email],
    )
    email.attach_alternative(html_body, "text/html")
    email.send()


from django.contrib.auth.tokens import default_token_generator
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode


def send_verification_email(user):
    platform_name = "NOVA"
    uidb64 = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    frontend_url = settings.FRONTEND_URL.rstrip("/")
    verify_link = f"{frontend_url}/verify-email/{uidb64}/{token}"
    reject_link = f"{frontend_url}/reject-email/{uidb64}/{token}"
    context = {
        "platform_name": platform_name,
        "user_name": getattr(user, "username", "") or user.email,
        "verify_link": verify_link,
        "reject_link": reject_link,
    }
    text_body = render_to_string("emails/verify_email.txt", context)
    html_body = render_to_string("emails/verify_email.html", context)
    email = EmailMultiAlternatives(
        subject=f"Verify your email - {platform_name}",
        body=text_body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[user.email],
    )
    email.attach_alternative(html_body, "text/html")
    email.send()


def send_password_reset_email(user):
    platform_name = "NOVA"
    from django.utils.encoding import force_bytes
    from django.utils.http import urlsafe_base64_encode

    from .tokens import PasswordResetTokenGeneratorEx

    generator = PasswordResetTokenGeneratorEx()
    uidb64 = urlsafe_base64_encode(force_bytes(user.pk))
    token = generator.make_token(user)
    frontend_url = settings.FRONTEND_URL.rstrip("/")
    link = f"{frontend_url}/reset-password/{uidb64}/{token}"
    context = {
        "platform_name": platform_name,
        "user_name": getattr(user, "username", "") or user.email,
        "link": link,
    }
    text_body = render_to_string("emails/password_reset.txt", context)
    html_body = render_to_string("emails/password_reset.html", context)
    email = EmailMultiAlternatives(
        subject=f"Reset your password - {platform_name}",
        body=text_body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[user.email],
    )
    email.attach_alternative(html_body, "text/html")
    email.send()


def send_recruiter_credentials(user, password):
    platform_name = "1337next"
    context = {
        "platform_name": platform_name,
        "user_name": getattr(user, "username", "") or user.email,
        "username": user.username,
        "password": password,
    }
    text_body = render_to_string("emails/recruiter_invitation.txt", context)
    html_body = render_to_string("emails/recruiter_invitation.html", context)
    email = EmailMultiAlternatives(
        subject=f"You have been invited to {platform_name} as a recruiter",
        body=text_body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[user.email],
    )
    email.attach_alternative(html_body, "text/html")
    email.send()
