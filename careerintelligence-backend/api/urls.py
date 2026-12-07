from django.urls import path

from .auth_serializers import EmailOrUsernameTokenObtainPairSerializer
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

from . import views
from . import auth_views
from . import administrator_views
from .career_guidance import StudentCareerGuidanceView


class EmailOrUsernameTokenObtainPairView(TokenObtainPairView):
    serializer_class = EmailOrUsernameTokenObtainPairSerializer


urlpatterns = [
    path("", views.api_status, name="api_status"),

    path(
        "auth/register/",
        auth_views.RegisterView.as_view(),
        name="register",
    ),
    path(
        "auth/verify-email/",
        auth_views.VerifyEmailOTPView.as_view(),
        name="verify_email",
    ),
    path(
        "auth/resend-verification/",
        auth_views.ResendEmailOTPView.as_view(),
        name="resend_email_otp",
    ),
    path(
        "auth/login/",
        EmailOrUsernameTokenObtainPairView.as_view(),
        name="token_obtain_pair",
    ),
    path(
        "auth/token/refresh/",
        TokenRefreshView.as_view(),
        name="token_refresh",
    ),
    path(
        "auth/me/",
        views.CurrentUserView.as_view(),
        name="current_user",
    ),

    path(
        "auth/password-reset/",
        views.PasswordResetRequestView.as_view(),
        name="password_reset_request",
    ),
    path(
        "auth/password-reset/confirm/",
        views.PasswordResetConfirmView.as_view(),
        name="password_reset_confirm",
    ),
    path(        "student/profile/",
        views.StudentProfileView.as_view(),
        name="student_profile",
    ),

    path(
        "skills/",
        views.SkillCatalogueView.as_view(),
        name="skill_catalogue",
    ),
    path(
        "student/skills/",
        views.StudentSkillsView.as_view(),
        name="student_skills",
    ),
    path(
        "student/skills/<int:pk>/",
        views.StudentSkillDetailView.as_view(),
        name="student_skill_detail",
    ),
    path(
        "student/documents/",
        views.StudentDocumentsView.as_view(),
        name="student_documents",
    ),
    path(
        "student/documents/<int:pk>/",
        views.StudentDocumentDetailView.as_view(),
        name="student_document_detail",
    ),
    path(
        "student/career-guidance/",
        StudentCareerGuidanceView.as_view(),
        name="student_career_guidance",
    ),
        path(
        "student/dashboard/",
        views.StudentDashboardView.as_view(),
        name="student_dashboard",
    ),
        path(
        "universities/",
        views.PublicUniversitiesView.as_view(),
        name="public_universities",
    ),
    path(        "careers/",
        views.PublicCareersView.as_view(),
        name="public_careers",
    ),
    path(
        "student/vacancies/",
        views.StudentVacanciesView.as_view(),
        name="student_vacancies",
    ),
    path(
        "university/skill-discoveries/",
        views.SkillDiscoveryReviewView.as_view(),
        name="university_skill_discoveries",
    ),
    path(
        "university/skill-discoveries/<int:pk>/",
        views.SkillDiscoveryReviewDetailView.as_view(),
        name="university_skill_discovery_review",
    ),    path(
        "employer/profile/",
        views.EmployerProfileView.as_view(),
        name="employer_profile",
    ),
    path(
        "employer/vacancies/",
        views.EmployerVacanciesView.as_view(),
        name="employer_vacancies",
    ),
    path(
        "employer/vacancies/<int:pk>/",
        views.EmployerVacancyDetailView.as_view(),
        name="employer_vacancy_detail",
    ),    path(
        "student/notifications/",
        views.StudentNotificationsView.as_view(),
        name="student_notifications",
    ),
    path(
        "student/notifications/<int:pk>/",
        views.StudentNotificationDetailView.as_view(),
        name="student_notification_detail",
    ),
    path(        "student/applications/",
        views.StudentApplicationsView.as_view(),
        name="student_applications",
    ),
    path(
        "employer/applications/",
        views.EmployerApplicationsView.as_view(),
        name="employer_applications",
    ),
    path(
        "employer/applications/<int:pk>/",
        views.EmployerApplicationDetailView.as_view(),
        name="employer_application_detail",
    ),
    path(
        "university/students/",
        views.UniversityStudentsView.as_view(),
        name="university_students",
    ),    path(
        "university/analytics/",
        views.UniversityAnalyticsView.as_view(),
        name="university_analytics",
    ),
    path(
        "administration/administrators/",
        administrator_views.AdministratorListCreateView.as_view(),
        name="administrator_list_create",
    ),
    path(
        "administration/administrators/<int:user_id>/deactivate/",
        administrator_views.AdministratorDeactivateView.as_view(),
        name="administrator_deactivate",
    ),
    path(
        "administration/audit/",
        administrator_views.AdministratorAuditListView.as_view(),
        name="administrator_audit",
    ),

    path(
        "administration/administrators/<int:user_id>/role/",
        administrator_views.AdministratorRoleChangeView.as_view(),
        name="administrator_role_change",
    ),
    path(
        "administration/administrators/<int:user_id>/reactivate/",
        administrator_views.AdministratorReactivateView.as_view(),
        name="administrator_reactivate",
    ),
    path(
        "administration/ownership/transfer/",
        administrator_views.SystemOwnershipTransferView.as_view(),
        name="system_ownership_transfer",
    ),
]











