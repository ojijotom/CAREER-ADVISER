import logging
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.core.mail import send_mail
from django.utils import timezone

from .models import EmailVerification


OTP_EXPIRY_MINUTES = 10
OTP_RESEND_COOLDOWN_SECONDS = 60
OTP_MAX_ATTEMPTS = 5

logger = logging.getLogger(__name__)


def issue_email_otp(user):
    """
    Generate, hash, store and email a six-digit verification code.
    """

    verification, _ = EmailVerification.objects.get_or_create(
        user=user
    )

    if verification.is_verified:
        return False, "This email address is already verified."

    now = timezone.now()

    if verification.otp_sent_at:
        elapsed = (now - verification.otp_sent_at).total_seconds()

        if elapsed < OTP_RESEND_COOLDOWN_SECONDS:
            remaining = int(
                OTP_RESEND_COOLDOWN_SECONDS - elapsed
            ) + 1

            return False, (
                f"Please wait {remaining} seconds before requesting "
                "another verification code."
            )

    otp = f"{secrets.randbelow(1_000_000):06d}"

    verification.otp_hash = make_password(otp)
    verification.otp_expires_at = now + timedelta(
        minutes=OTP_EXPIRY_MINUTES
    )
    verification.otp_sent_at = now
    verification.otp_attempts = 0

    verification.save(
        update_fields=[
            "otp_hash",
            "otp_expires_at",
            "otp_sent_at",
            "otp_attempts",
            "updated_at",
        ]
    )

    subject = "Verify your Career Adviser account"

    message = (
        f"Hello {user.first_name or user.username},\n\n"
        f"Your Career Adviser email verification code is: {otp}\n\n"
        f"This code expires in {OTP_EXPIRY_MINUTES} minutes.\n"
        "Do not share this code with anyone.\n\n"
        "If you did not create this account, you can ignore this email."
    )

    try:
        send_mail(
            subject=subject,
            message=message,
            from_email=getattr(
                settings,
                "DEFAULT_FROM_EMAIL",
                "no-reply@careerintelligence.local",
            ),
            recipient_list=[user.email],
            fail_silently=False,
        )
    except Exception:
        logger.exception(
            "Email OTP delivery failed for user_id=%s email=%s",
            user.id,
            user.email,
        )

        # Invalidate the code if delivery fails.
        verification.otp_hash = ""
        verification.otp_expires_at = None
        verification.otp_sent_at = None
        verification.save(
            update_fields=[
                "otp_hash",
                "otp_expires_at",
                "otp_sent_at",
                "updated_at",
            ]
        )
        raise

    return True, "A verification code has been sent to your email address."
