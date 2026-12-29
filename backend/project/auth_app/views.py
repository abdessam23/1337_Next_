import logging
import os
import random
import secrets
import smtplib

import requests
from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.db import DatabaseError, transaction
from django.db.models import Q
from django.http import HttpResponse
from django.shortcuts import redirect
from django.utils import timezone
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from profiles.models import StudentProfile
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from .emails import send_verification_email
from .models import User
from .serializers import (
    AvatarSerializer,
    RegisterSerializer,
    UserSerializer,
    UserUpdateSerializer,
)
from .tokens import PasswordResetTokenGeneratorEx

logger = logging.getLogger(__name__)
from urllib.parse import urlencode

from django.contrib.auth.tokens import default_token_generator
from rest_framework.parsers import FormParser, MultiPartParser

from .rate_limits import client_ip


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = (AllowAny,)

    def perform_create(self, serializer):
        user = serializer.save()
        # Recruiter accounts get their first email only after admin approval.
        # Existing pending accounts are handled by the serializer.
        if user.role == User.Role.CEO or getattr(serializer, "_resend_existing", None):
            return
        try:
            send_verification_email(user)
        except (smtplib.SMTPException, OSError):
            logger.exception(
                "Failed to send verification email to %s", getattr(user, "email", user)
            )

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        headers = self.get_success_headers(serializer.data)
        return Response(
            {
                "detail": "Account created, check your email to verify it.",
                "user": serializer.data,
            },
            status=status.HTTP_201_CREATED,
            headers=headers,
        )


class VerifyEmailView(APIView):
    permission_classes = (AllowAny,)

    def post(self, request):
        uid = request.data.get("uid")
        token = request.data.get("token")
        try:
            uid_int = force_str(urlsafe_base64_decode(uid))
            user = User.objects.get(pk=uid_int)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            return Response({"detail": "Invalid or expired link."}, status=400)
        if user.email_verification_status == User.EmailVerificationStatus.REJECTED:
            return Response({"detail": "This account was rejected."}, status=400)
        if user.email_verification_status == User.EmailVerificationStatus.VERIFIED:
            # Idempotent: clicking an already-verified link again still succeeds.
            return Response({"detail": "Email already verified."}, status=200)
        if not default_token_generator.check_token(user, token):
            return Response({"detail": "Invalid or expired link."}, status=400)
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
        return Response({"detail": "Email verified successfully."}, status=200)


class RejectEmailView(APIView):
    permission_classes = (AllowAny,)

    def post(self, request):
        uid = request.data.get("uid")
        token = request.data.get("token")
        try:
            uid_int = force_str(urlsafe_base64_decode(uid))
            user = User.objects.get(pk=uid_int)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            return Response({"detail": "Invalid or expired link."}, status=400)
        if not default_token_generator.check_token(user, token):
            return Response({"detail": "Invalid or expired link."}, status=400)
        if user.email_verification_status == User.EmailVerificationStatus.VERIFIED:
            return Response({"detail": "This account is already verified."}, status=200)
        user.is_active = False
        user.email_verification_status = User.EmailVerificationStatus.REJECTED
        user.save(update_fields=["is_active", "email_verification_status"])
        return Response(
            {"detail": "Thanks, this account will not be activated."}, status=200
        )


class ResendVerificationView(APIView):
    permission_classes = (AllowAny,)

    def post(self, request):
        identifier = request.data.get("identifier")
        if identifier is None:
            identifier = request.data.get("email")
        identifier = str(identifier).strip() if identifier is not None else ""
        ip = client_ip(request)
        if identifier:
            key = f"rate:resend-verification:{ip}:{identifier.lower()}"
            try:
                count = cache.incr(key)
            except ValueError:
                count = None
            if count is None:
                cache.set(key, 1, 3600)
                count = 1
            elif count == 1:
                # Fresh key: expire it after one hour.
                cache.expire(key, 3600)
            if count > 3:
                return Response(
                    {
                        "detail": "If this account exists and is not verified, a new email was sent."
                    },
                    status=429,
                )
        try:
            user = User.objects.get(
                Q(email__iexact=identifier) | Q(username__iexact=identifier)
            )
        except (TypeError, ValueError, User.DoesNotExist, User.MultipleObjectsReturned):
            user = None
        if (
            user is not None
            and user.role != User.Role.CEO
            and user.email_verification_status == User.EmailVerificationStatus.PENDING
        ):
            try:
                send_verification_email(user)
            except (smtplib.SMTPException, OSError):
                logger.exception("Failed to send verification email to %s", identifier)
        return Response(
            {
                "detail": "If this account exists and is not verified, a new email was sent."
            },
            status=200,
        )


class PasswordResetRequestView(APIView):
    permission_classes = (AllowAny,)

    def post(self, request):
        from .rate_limits import (
            clear_password_reset_failures,
            is_password_reset_blocked,
            password_reset_retry_after,
            register_password_reset_failure,
        )

        # A client that kept submitting unknown emails is temporarily blocked.
        if is_password_reset_blocked(request):
            retry_after = password_reset_retry_after(request)
            return Response(
                {
                    "code": "password_reset_blocked",
                    "detail": (
                        "Too many attempts with an unknown email. "
                        f"Please try again in {max(retry_after // 60, 1)} minute(s)."
                    ),
                    "retry_after": retry_after,
                },
                status=429,
            )

        email = request.data.get("email")
        user = User.objects.filter(email__iexact=email, is_active=True).first()

        if user is None:
            # Unknown email: count it, but never reveal that it does not exist.
            if register_password_reset_failure(request):
                retry_after = password_reset_retry_after(request)
                return Response(
                    {
                        "code": "password_reset_blocked",
                        "detail": (
                            "Too many attempts with an unknown email. "
                            f"Please try again in {max(retry_after // 60, 1)} minute(s)."
                        ),
                        "retry_after": retry_after,
                    },
                    status=429,
                )
        else:
            clear_password_reset_failures(request)
            try:
                from .emails import send_password_reset_email

                send_password_reset_email(user)
            except (smtplib.SMTPException, OSError):
                logger.exception("Failed to send password reset email to %s", email)
            # Flag this client so one wrong login now blocks for 10 minutes.
            from .rate_limits import mark_post_reset

            mark_post_reset(request, user.username)

        return Response(
            {
                "detail": "If an account exists with this email, a reset link has been sent."
            },
            status=200,
        )


class PasswordResetConfirmView(APIView):
    permission_classes = (AllowAny,)

    def post(self, request):
        uid = request.data.get("uid")
        token = request.data.get("token")
        new_password = request.data.get("new_password")
        try:
            uid_int = force_str(urlsafe_base64_decode(uid))
            user = User.objects.get(pk=uid_int)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            return Response({"detail": "Invalid or expired link."}, status=400)
        generator = PasswordResetTokenGeneratorEx()
        if not generator.check_token(user, token):
            return Response({"detail": "Invalid or expired link."}, status=400)
        try:
            validate_password(new_password, user)
        except ValidationError as e:
            return Response({"errors": e.messages}, status=400)
        with transaction.atomic():
            user.set_password(new_password)
            user.is_active = True
            user.email_verification_status = User.EmailVerificationStatus.VERIFIED
            user.email_verified_at = timezone.now()
            user.save()

            from rest_framework_simplejwt.token_blacklist.models import (
                BlacklistedToken,
                OutstandingToken,
            )

            for outstanding_token in OutstandingToken.objects.filter(user=user):
                BlacklistedToken.objects.get_or_create(token=outstanding_token)
        return Response({"detail": "Password has been reset successfully."}, status=200)


class AvatarView(APIView):
    permission_classes = (IsAuthenticated,)
    parser_classes = (MultiPartParser, FormParser)
    # <<<<<<< HEAD

    #     def patch(self, request):
    #         serializer = AvatarSerializer(request.user, data=request.data, partial=True)
    #         serializer.is_valid(raise_exception=True)
    #         old = request.user.profile_picture          # FieldFile for the current image
    #         old_name = old.name if old else None
    #         serializer.save()                           # may write a new file to avatars/
    #         new = request.user.profile_picture
    #         # Only delete when a different file actually replaced it.
    #         if old_name and (not new or new.name != old_name):
    #             old.delete(save=False)                  # remove the old file from storage
    # =======

    def get(self, request):
        from django.http import FileResponse

        picture = request.user.profile_picture
        if not picture:
            return Response({"detail": "No profile photo."}, status=404)
        try:
            response = FileResponse(picture.open("rb"))
        except FileNotFoundError:
            return Response({"detail": "Profile photo not found."}, status=404)
        response["Cache-Control"] = "private, no-store"
        return response

    def patch(self, request):
        serializer = AvatarSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        old_name = request.user.profile_picture.name
        storage = request.user.profile_picture.storage
        serializer.save()
        if old_name and old_name != request.user.profile_picture.name:
            storage.delete(old_name)
        # >>>>>>> medel
        return Response(UserSerializer(request.user, context={"request": request}).data)

    # <<<<<<< HEAD
    def delete(self, request):
        user = request.user
        old = user.profile_picture
        if old:
            old.delete(save=False)  # removes the file from storage, keeps model unsaved
        user.profile_picture = None
        user.save(update_fields=["profile_picture"])
        return Response(UserSerializer(user, context={"request": request}).data)


# =======
# class AccountUpdateThrottle(UserRateThrottle):
#     scope = "account_update"
#     rate = "10/min"

# >>>>>>> medel


class MeView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data)

    def patch(self, request):
        serializer = UserUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(UserSerializer(request.user, context={"request": request}).data)


class HealthView(APIView):
    def get(self, request):
        return Response({"status": "ok"})


class ContactInfoView(APIView):
    permission_classes = (AllowAny,)
    authentication_classes = ()

    def get(self, request):
        return Response(
            {
                "whatsapp_number": settings.CONTACT_WHATSAPP_NUMBER,
                "email": settings.CONTACT_EMAIL,
            }
        )


class LogoutView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request):
        refresh_token = request.data.get("refresh")

        if not refresh_token:
            return Response({"error": "Refresh token is required."}, status=400)

        try:
            token = RefreshToken(refresh_token)
            token.blacklist()
            return Response({"message": "Successfully logged out."}, status=200)
        except TokenError:
            return Response(
                {"error": "Invalid or expired refresh token."},
                status=400,
            )


class FortyTwoLoginView(APIView):
    permission_classes = (AllowAny,)

    def get(self, request):
        client_id = os.environ.get("FORTY_TWO_CLIENT_ID")
        redirect_uri = os.environ.get("FORTY_TWO_REDIRECT_URL")
        if not client_id or not redirect_uri:
            return HttpResponse(
                "42 OAuth is not configured. Set 42_CLIENT_ID and 42_REDIRECT_URL.",
                status=503,
                content_type="text/plain",
            )
        state = secrets.token_urlsafe(32)
        request.session["42_oauth_state"] = state
        query = urlencode(
            {
                "client_id": client_id,
                "redirect_uri": redirect_uri,
                "response_type": "code",
                "scope": "public",
                "state": state,
            }
        )
        return redirect(f"https://api.intra.42.fr/oauth/authorize?{query}")


class FortyTwoCallbackView(APIView):
    permission_classes = (AllowAny,)
    authentication_classes = ()

    def get(self, request):
        # 1. Validate OAuth state
        code = request.GET.get("code")
        received_state = request.GET.get("state")
        saved_state = request.session.get("42_oauth_state")

        if not code:
            return HttpResponse("Missing authorization code", status=400)

        if not saved_state or received_state != saved_state:
            return HttpResponse("Invalid OAuth state", status=400)

        request.session.pop("42_oauth_state", None)

        # 2. Handle authorization errors
        if request.GET.get("error"):
            return HttpResponse("42 authorization was denied", status=400)

        # 3. Exchange authorization code for a 42 access token
        try:
            token_response = requests.post(
                "https://api.intra.42.fr/oauth/token",
                data={
                    "grant_type": "authorization_code",
                    "client_id": os.environ.get("FORTY_TWO_CLIENT_ID"),
                    "client_secret": os.environ.get("FORTY_TWO_CLIENT_SECRET"),
                    "code": code,
                    "redirect_uri": os.environ.get("FORTY_TWO_REDIRECT_URL"),
                },
                timeout=10,
            )
            if not token_response.ok:
                try:
                    token_error = token_response.json().get("error")
                except (ValueError, AttributeError):
                    token_error = "unavailable"
                logger.warning(
                    "42 OAuth token exchange rejected (HTTP %s, error=%s)",
                    token_response.status_code,
                    token_error or "unavailable",
                )
                return HttpResponse("Could not obtain 42 token", status=502)

            forty_two_token = token_response.json()
            access_token = forty_two_token["access_token"]
            # The authorization code is short-lived and should only be used once.

            # 4. Retrieve the student's identity, fetch the 42user
            user_response = requests.get(
                "https://api.intra.42.fr/v2/me",
                headers={"Authorization": f"Bearer {access_token}"},
                timeout=10,
            )

            if not user_response.ok:
                return HttpResponse("Could not retrieve 42 user", status=502)

            forty_two_user = user_response.json()

        except (requests.RequestException, ValueError, KeyError):
            return HttpResponse(
                "42 authentication request failed",
                status=502,
            )
        # 5. Validate the required identity fields
        forty_two_id = forty_two_user.get("id")
        username = forty_two_user.get("login")
        email = forty_two_user.get("email")

        if not forty_two_id or not username or not email:
            return HttpResponse(
                "Incomplete user information from 42",
                status=502,
            )

        # 6. Find or create the local user safely
        try:
            with transaction.atomic():
                user = User.objects.filter(forty_two_id=forty_two_id).first()

                if user is None:
                    existing_user = User.objects.filter(username=username).first()

                    if existing_user:
                        # Only link an existing account when the
                        # email matches and it isn't linked elsewhere.
                        if (
                            existing_user.email.casefold() != email.casefold()
                            or existing_user.forty_two_id is not None
                        ):
                            return HttpResponse(
                                "Account conflict. Contact an administrator.",
                                status=409,
                            )
                        user = existing_user
                        user.forty_two_id = forty_two_id
                        user.save(update_fields=["forty_two_id"])
                    else:
                        if User.objects.filter(email__iexact=email).exists():
                            return HttpResponse(
                                "Email already belongs to another account.",
                                status=409,
                            )

                    user = User.objects.create_user(
                        username=username,
                        email=email,
                        password=None,
                        role=User.Role.STUDENT,
                        forty_two_id=forty_two_id,
                    )
                    # 42 already confirmed the email, so the account is active.
                    user.is_active = True
                    user.email_verification_status = (
                        User.EmailVerificationStatus.VERIFIED
                    )
                    user.email_verified_at = timezone.now()
                    user.save(
                        update_fields=[
                            "is_active",
                            "email_verification_status",
                            "email_verified_at",
                        ]
                    )
                # Keep existing roles; don't promote users.
                if user.role == User.Role.STUDENT:
                    StudentProfile.objects.get_or_create(user=user)
        except DatabaseError:
            logger.exception("Could not create or retrieve local 42 account")
            return HttpResponse(
                "Could not create or retrieve local account",
                status=500,
            )
        # 7. Issue YOUR application's JWTs
        refresh = RefreshToken.for_user(user)

        access_token = str(refresh.access_token)
        refresh_token = str(refresh)
        # 8. Redirect to the frontend.
        # Development example; see the security note below.
        params = urlencode(
            {
                "access": access_token,
                "refresh": refresh_token,
            }
        )
        frontend_url = os.environ["FRONTEND_URL"].rstrip("/")
        return redirect(f"{frontend_url}/#oauth?{params}")


class CustomLoginView(APIView):
    permission_classes = (AllowAny,)
    throttle_classes = (AnonRateThrottle,)  # Prevents spamming the login endpoint

    def post(self, request):
        identifier = (
            request.data.get("username") or request.data.get("email") or ""
        ).strip()
        password = request.data.get("password") or ""

        user = None
        if identifier:
            try:
                user = User.objects.get(
                    Q(email__iexact=identifier) | Q(username__iexact=identifier)
                )
            except (User.DoesNotExist, User.MultipleObjectsReturned):
                user = None

        # Do not rely on authenticate(): the default backend silently returns None
        # for inactive users, which would hide the real reason behind "wrong password".
        # Look up the user, check the password manually, and only then check status.
        if user is not None and user.check_password(password):
            if user.email_verification_status == User.EmailVerificationStatus.PENDING:
                if user.role == User.Role.CEO:
                    return Response(
                        {"detail": "Your request is under process."},
                        status=403,
                    )
                return Response(
                    {"detail": "Please verify your email first. Check your inbox."},
                    status=403,
                )
            if user.email_verification_status == User.EmailVerificationStatus.REJECTED:
                return Response(
                    {"detail": "This account was not confirmed and cannot be used."},
                    status=403,
                )
            if not user.is_active:
                return Response({"detail": "This account is inactive."}, status=403)

            # 2. Generate a secure 6-digit random number
            otp_code = str(random.randint(100000, 999999))

            # 3. Save to Redis with a 5-minute (300s) timeout
            redis_key = f"otp_user_{user.id}"
            cache.set(redis_key, otp_code, timeout=300)

            # 4. Send the email
            try:
                send_mail(
                    subject="Your 1337 Security Code",
                    message=f"Your login code is {otp_code}. It will expire in 5 minutes.",
                    from_email=os.environ.get("DEFAULT_FROM_EMAIL", ""),
                    recipient_list=[user.email],
                    fail_silently=False,
                )
            except (smtplib.SMTPException, OSError):
                logger.exception("Failed to send OTP email to %s", user.email)
                return Response(
                    {"detail": "Failed to send email. Please try again."}, status=500
                )

            # 5. THE INTERCEPT: Send the flag React is waiting for
            return Response(
                {"requires_email_otp": True, "user_id": user.id}, status=200
            )

        return Response({"detail": "Invalid credentials"}, status=401)


class VerifyEmailOTPView(APIView):
    permission_classes = (AllowAny,)
    throttle_classes = (AnonRateThrottle,)

    def post(self, request):
        user_id = request.data.get("user_id")
        submitted_code = request.data.get("code")

        if not user_id or not submitted_code:
            return Response({"detail": "Missing user ID or code."}, status=400)

        # 1. Fetch the code from Redis using the exact same key
        redis_key = f"otp_user_{user_id}"
        stored_code = cache.get(redis_key)

        # 2. Check if it expired (Redis auto-deletes it after 5 mins)
        if not stored_code:
            return Response(
                {"detail": "Code expired or invalid. Please log in again."}, status=400
            )

        # 3. Check if the codes match
        if str(stored_code) == str(submitted_code):
            # CRITICAL: Prevent Replay Attacks by deleting the code immediately
            cache.delete(redis_key)

            try:
                user = User.objects.get(id=user_id)
            except User.DoesNotExist:
                return Response({"detail": "User not found."}, status=404)

            # 4. Generate the final JWT token
            refresh = RefreshToken.for_user(user)

            # Return the exact JSON structure your React App.jsx expects
            return Response(
                {
                    "access": str(refresh.access_token),
                    "refresh": str(refresh),
                    "id": user.id,
                    "username": user.username,
                    "role": getattr(user, "role", "STUDENT"),
                },
                status=200,
            )

        # If the code was wrong
        return Response({"detail": "Invalid 6-digit code."}, status=400)
