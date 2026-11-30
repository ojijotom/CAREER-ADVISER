from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core import mail
from django.test import TestCase, override_settings
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework import status
from rest_framework.test import APIClient


User = get_user_model()


@override_settings(
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    DEFAULT_FROM_EMAIL="noreply@careerintelligence.test",
    FRONTEND_URL="http://localhost:5173",
)
class PasswordResetTests(TestCase):

    def setUp(self):
        self.client = APIClient()
        self.request_url = "/api/auth/password-reset/"
        self.confirm_url = "/api/auth/password-reset/confirm/"

        self.password = "OriginalSecure@2026"
        self.user = User.objects.create_user(
            username="resetstudent",
            email="resetstudent@example.com",
            password=self.password,
            first_name="Reset",
        )

    def create_reset_credentials(self):
        uid = urlsafe_base64_encode(force_bytes(self.user.pk))
        token = default_token_generator.make_token(self.user)
        return uid, token

    def test_password_reset_request_sends_email(self):
        response = self.client.post(
            self.request_url,
            {"email": self.user.email},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn(
            "http://localhost:5173/reset-password/",
            mail.outbox[0].body,
        )

    def test_unknown_email_gets_generic_response(self):
        response = self.client.post(
            self.request_url,
            {"email": "unknown@example.com"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 0)
        self.assertIn("If an account exists", response.data["message"])

    def test_password_can_be_reset_with_valid_token(self):
        uid, token = self.create_reset_credentials()
        new_password = "NewCareerPassword@2026!"

        response = self.client.post(
            self.confirm_url,
            {
                "uid": uid,
                "token": token,
                "new_password": new_password,
                "confirm_password": new_password,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(new_password))

    def test_invalid_token_is_rejected(self):
        uid, token = self.create_reset_credentials()

        response = self.client.post(
            self.confirm_url,
            {
                "uid": uid,
                "token": "invalid-token",
                "new_password": "NewCareerPassword@2026!",
                "confirm_password": "NewCareerPassword@2026!",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_password_mismatch_is_rejected(self):
        uid, token = self.create_reset_credentials()

        response = self.client.post(
            self.confirm_url,
            {
                "uid": uid,
                "token": token,
                "new_password": "NewCareerPassword@2026!",
                "confirm_password": "DifferentPassword@2026!",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_reset_token_cannot_be_reused(self):
        uid, token = self.create_reset_credentials()
        new_password = "NewCareerPassword@2026!"

        payload = {
            "uid": uid,
            "token": token,
            "new_password": new_password,
            "confirm_password": new_password,
        }

        first_response = self.client.post(
            self.confirm_url,
            payload,
            format="json",
        )

        second_response = self.client.post(
            self.confirm_url,
            payload,
            format="json",
        )

        self.assertEqual(first_response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            second_response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )
