from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password
from django.db import transaction
from django.utils import timezone

from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .auth_serializers import RegisterSerializer
from .email_otp import (
    issue_email_otp,
    OTP_MAX_ATTEMPTS,
)
from .models import EmailVerification, UserProfile


User = get_user_model()


def build_user_response(user):
    profile = user.career_profile

    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "role": profile.role,
        "phone_number": profile.phone_number,
    }


class RegisterView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = serializer.save()

        is_student = (
            user.career_profile.role == UserProfile.Role.STUDENT
        )

        if is_student:
            sent = False
            message = (
                "Your student account was created successfully. "
                "You can now sign in without email verification."
            )
        else:
            try:
                sent, message = issue_email_otp(user)
            except Exception:
                sent = False
                message = (
                    "Your account was created, but the verification email "
                    "could not be delivered. Please try resending the code."
                )

        return Response(
            {
                "message": message,
                "verification_required": not is_student,
                "email_sent": sent,
                "email": user.email,
                "user": build_user_response(user),
            },
            status=status.HTTP_201_CREATED,
        )


class VerifyEmailOTPView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        email = str(request.data.get("email", "")).strip().lower()
        otp = str(request.data.get("otp", "")).strip()

        if not email or len(otp) != 6 or not otp.isdigit():
            return Response(
                {"message": "Enter your email address and six-digit code."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = User.objects.filter(email__iexact=email).first()

        if not user:
            return Response(
                {"message": "Invalid email address or verification code."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            verification = (
                EmailVerification.objects
                .select_for_update()
                .filter(user=user)
                .first()
            )

            if not verification:
                return Response(
                    {"message": "No pending email verification was found."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if verification.is_verified:
                return Response(
                    {"message": "This email address is already verified. Please sign in."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if verification.otp_attempts >= OTP_MAX_ATTEMPTS:
                verification.otp_hash = ""
                verification.otp_expires_at = None
                verification.save(
                    update_fields=[
                        "otp_hash",
                        "otp_expires_at",
                        "updated_at",
                    ]
                )
                return Response(
                    {"message": "Too many attempts. Request a new verification code."},
                    status=status.HTTP_429_TOO_MANY_REQUESTS,
                )

            if (
                not verification.otp_hash
                or not verification.otp_expires_at
                or timezone.now() >= verification.otp_expires_at
            ):
                verification.otp_hash = ""
                verification.otp_expires_at = None
                verification.save(
                    update_fields=[
                        "otp_hash",
                        "otp_expires_at",
                        "updated_at",
                    ]
                )
                return Response(
                    {"message": "Your verification code has expired. Request a new one."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not check_password(otp, verification.otp_hash):
                verification.otp_attempts += 1

                locked = verification.otp_attempts >= OTP_MAX_ATTEMPTS

                if locked:
                    verification.otp_hash = ""
                    verification.otp_expires_at = None

                verification.save(
                    update_fields=[
                        "otp_attempts",
                        "otp_hash",
                        "otp_expires_at",
                        "updated_at",
                    ]
                )

                if locked:
                    return Response(
                        {"message": "Too many incorrect attempts. Request a new verification code."},
                        status=status.HTTP_429_TOO_MANY_REQUESTS,
                    )

                remaining = OTP_MAX_ATTEMPTS - verification.otp_attempts

                return Response(
                    {
                        "message": "Incorrect verification code.",
                        "attempts_remaining": remaining,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            verification.is_verified = True
            verification.otp_hash = ""
            verification.otp_expires_at = None
            verification.otp_attempts = 0
            verification.save(
                update_fields=[
                    "is_verified",
                    "otp_hash",
                    "otp_expires_at",
                    "otp_attempts",
                    "updated_at",
                ]
            )

        profile = user.career_profile
        response_data = {
            "message": "Email address verified successfully.",
            "email_verified": True,
            "user": build_user_response(user),
        }

        if profile.role == UserProfile.Role.UNIVERSITY:
            response_data["pending_approval"] = True
            response_data["message"] = (
                "Email verified successfully. Your university account "
                "is now awaiting administrator approval."
            )
        else:
            refresh = RefreshToken.for_user(user)
            response_data["tokens"] = {
                "refresh": str(refresh),
                "access": str(refresh.access_token),
            }

        return Response(response_data, status=status.HTTP_200_OK)


class ResendEmailOTPView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        email = str(request.data.get("email", "")).strip().lower()

        if not email:
            return Response(
                {"message": "Enter your email address."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = User.objects.filter(email__iexact=email).first()

        if not user:
            return Response(
                {"message": "If the account requires verification, a new code will be sent."},
                status=status.HTTP_200_OK,
            )

        verification = getattr(user, "email_verification", None)

        if not verification or verification.is_verified:
            return Response(
                {"message": "If the account requires verification, a new code will be sent."},
                status=status.HTTP_200_OK,
            )

        try:
            sent, message = issue_email_otp(user)
        except Exception:
            return Response(
                {"message": "The verification email could not be delivered. Please try again later."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        if not sent:
            return Response(
                {"message": message},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        return Response(
            {"message": message},
            status=status.HTTP_200_OK,
        )
