from django.contrib.auth.tokens import PasswordResetTokenGenerator


class PasswordResetTokenGeneratorEx(PasswordResetTokenGenerator):
    key_salt = "auth_app.PasswordResetTokenGeneratorEx"

    def _get_timeout(self):
        return 3600


class RecruiterInvitationTokenGenerator(PasswordResetTokenGenerator):
    key_salt = "auth_app.RecruiterInvitationTokenGenerator"

    def _get_timeout(self):
        return 3 * 24 * 3600
