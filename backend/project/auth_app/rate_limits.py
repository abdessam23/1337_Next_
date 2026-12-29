"""Centralised login / password-reset rate limiting helpers.

Backed by Django's cache (Redis in production). Keys are namespaced so the
login counter and the password-reset counter never collide, and the client IP
is part of every key so one attacker cannot lock out other users.
"""

from django.core.cache import cache
from django_redis.exceptions import ConnectionInterrupted

LOGIN_MAX_FAILURES = 3
LOGIN_WINDOW_SECONDS = 15 * 60

PASSWORD_RESET_MAX_FAILURES = 3
PASSWORD_RESET_BLOCK_SECONDS = 15 * 60

# After a password-reset request the next wrong login blocks for 10 minutes.
POST_RESET_FLAG_SECONDS = 15 * 60
LOGIN_BLOCK_SECONDS = 10 * 60


def client_ip(request):
    """Best-effort client IP, honouring a reverse proxy."""
    if request is None:
        return "unknown"
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR", "unknown")


def _login_key(request, username):
    return f"rate:login:{client_ip(request)}:{(username or '').lower()}"


def register_login_failure(request, username):
    """Increment the failed-login counter and return the new count."""
    key = _login_key(request, username)
    failures = cache.get(key, 0) + 1
    cache.set(key, failures, LOGIN_WINDOW_SECONDS)
    return failures


def clear_login_failures(request, username):
    cache.delete(_login_key(request, username))
    cache.delete(_post_reset_key(request, username))
    cache.delete(_login_block_key(request, username))


def _post_reset_key(request, username):
    return f"rate:login:postreset:{client_ip(request)}:{(username or '').lower()}"


def _login_block_key(request, username):
    return f"rate:login:block:{client_ip(request)}:{(username or '').lower()}"


def mark_post_reset(request, username):
    """Remember that this client just asked for a password reset."""
    cache.set(_post_reset_key(request, username), True, POST_RESET_FLAG_SECONDS)


def is_post_reset(request, username):
    return bool(cache.get(_post_reset_key(request, username)))


def is_login_blocked(request, username):
    return bool(cache.get(_login_block_key(request, username)))


def login_block_retry_after(request, username):
    try:
        return max(int(cache.ttl(_login_block_key(request, username)) or 0), 0)
    except (AttributeError, TypeError, ValueError, ConnectionInterrupted):
        return LOGIN_BLOCK_SECONDS


def block_login(request, username):
    """Block all login attempts for this client/username for 10 minutes."""
    cache.set(_login_block_key(request, username), True, LOGIN_BLOCK_SECONDS)
    cache.delete(_post_reset_key(request, username))
    cache.delete(_login_key(request, username))


def _reset_failure_key(request):
    return f"rate:pwreset:fail:{client_ip(request)}"


def _reset_block_key(request):
    return f"rate:pwreset:block:{client_ip(request)}"


def is_password_reset_blocked(request):
    """True when the client exhausted its wrong-email attempts."""
    return bool(cache.get(_reset_block_key(request)))


def password_reset_retry_after(request):
    """Seconds left in the current block (0 when not blocked)."""
    try:
        return max(int(cache.ttl(_reset_block_key(request)) or 0), 0)
    except (AttributeError, TypeError, ValueError, ConnectionInterrupted):
        return PASSWORD_RESET_BLOCK_SECONDS


def register_password_reset_failure(request):
    """Count a reset request for an unknown email.

    Returns ``True`` when this failure triggers (or extends) the 15-minute
    block, ``False`` otherwise.
    """
    key = _reset_failure_key(request)
    failures = cache.get(key, 0) + 1
    if failures >= PASSWORD_RESET_MAX_FAILURES:
        cache.set(_reset_block_key(request), True, PASSWORD_RESET_BLOCK_SECONDS)
        cache.delete(key)
        return True
    cache.set(key, failures, PASSWORD_RESET_BLOCK_SECONDS)
    return False


def clear_password_reset_failures(request):
    cache.delete(_reset_failure_key(request))
