from unittest.mock import patch
from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from rest_framework import status

from .models import (
    UserProfile,
    StudentProfile,
    EmployerProfile,
    UniversityProfile,
    Skill,
    StudentSkill,
    Vacancy,
    Career,
    VacancySkill,
    JobApplication,
    Notification,
    StudentDocument,
    IntelligenceAnalysis,
    SkillDiscovery,
    SkillDiscoveryOccurrence,
)
from types import SimpleNamespace
from django.contrib.auth.models import AnonymousUser

from .permissions import (
    IsStudent,
    IsEmployer,
    IsUniversity,
    IsStudentOrUniversity,
    IsCareerAdmin,
    IsStudentRecordOwner,
    IsEmployerRecordOwner,
    IsUniversityRecordOwner,
)
import io
import tempfile
import zipfile

from pathlib import Path

from django.conf import settings
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings

from .models import StudentDocument
User = get_user_model()


class AuthenticationAPITests(TestCase):

    def setUp(self):
        self.client = APIClient()

        self.register_url = "/api/auth/register/"
        self.login_url = "/api/auth/login/"
        self.refresh_url = "/api/auth/token/refresh/"
        self.me_url = "/api/auth/me/"

        self.password = "CareerTest@2026Secure"

    def register_user(self, role="student", username="teststudent", university_id=None):
        data = {
            "username": username,
            "email": f"{username}@example.com",
            "password": self.password,
            "password_confirm": self.password,
            "first_name": "Test",
            "last_name": "User",
            "role": role,
            "phone_number": "0700000000",
        }

        if university_id is not None:
            data["university_id"] = university_id

        if role == "employer":
            data["company_name"] = "Test Technologies"

        elif role == "university":
            data["institution_name"] = "Test University"

        return self.client.post(
            self.register_url,
            data,
            format="json",
        )

    def test_student_registration(self):
        response = self.register_user()

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        user = User.objects.get(username="teststudent")

        self.assertTrue(user.check_password(self.password))
        self.assertTrue(
            hasattr(user.career_profile, "student_profile")
        )
        self.assertFalse(response.data["verification_required"])
        self.assertFalse(response.data["email_sent"])
        self.assertNotIn("tokens", response.data)

        verification = user.email_verification
        self.assertFalse(verification.is_verified)

    def test_student_registration_with_verified_university(self):
        university_response = self.register_user(
            role="university",
            username="verifieduniversity",
        )
        self.assertEqual(university_response.status_code, status.HTTP_201_CREATED)

        university_user = User.objects.get(username="verifieduniversity")
        university = university_user.career_profile.university_profile
        university.is_verified = True
        university.save(update_fields=["is_verified"])

        response = self.register_user(
            username="studentwithuniversity",
            university_id=university.id,
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        student_user = User.objects.get(username="studentwithuniversity")
        self.assertEqual(
            student_user.career_profile.student_profile.university_id,
            university.id,
        )

    def test_student_can_register_without_university(self):
        response = self.register_user(username="studentwithoutuniversity")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        student_user = User.objects.get(username="studentwithoutuniversity")
        self.assertIsNone(
            student_user.career_profile.student_profile.university
        )

    def test_student_cannot_select_unverified_university(self):
        university_response = self.register_user(
            role="university",
            username="unverifieduniversity",
        )
        self.assertEqual(university_response.status_code, status.HTTP_201_CREATED)

        university_user = User.objects.get(username="unverifieduniversity")
        university = university_user.career_profile.university_profile

        response = self.register_user(
            username="studentselectingunverified",
            university_id=university.id,
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(
            User.objects.filter(username="studentselectingunverified").exists()
        )

    def test_employer_cannot_select_university(self):
        university_response = self.register_user(
            role="university",
            username="universityforemployer",
        )
        self.assertEqual(university_response.status_code, status.HTTP_201_CREATED)

        university_user = User.objects.get(username="universityforemployer")
        university = university_user.career_profile.university_profile
        university.is_verified = True
        university.save(update_fields=["is_verified"])

        response = self.register_user(
            role="employer",
            username="employerselectinguniversity",
            university_id=university.id,
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(
            User.objects.filter(username="employerselectinguniversity").exists()
        )

    def test_employer_registration(self):
        response = self.register_user(
            role="employer",
            username="testemployer",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        user = User.objects.get(username="testemployer")

        self.assertEqual(
            user.career_profile.role,
            UserProfile.Role.EMPLOYER,
        )

        self.assertFalse(
            user.career_profile.employer_profile.is_verified
        )

    def test_university_registration(self):
        response = self.register_user(
            role="university",
            username="testuniversity",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        user = User.objects.get(username="testuniversity")

        self.assertEqual(
            user.career_profile.role,
            UserProfile.Role.UNIVERSITY,
        )

        self.assertFalse(
            user.career_profile.university_profile.is_verified
        )

    def test_passwords_must_match(self):
        data = {
            "username": "mismatchuser",
            "email": "mismatch@example.com",
            "password": self.password,
            "password_confirm": "DifferentPassword@2026",
            "role": "student",
        }

        response = self.client.post(
            self.register_url,
            data,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.assertFalse(
            User.objects.filter(username="mismatchuser").exists()
        )

    def test_duplicate_email_is_rejected(self):
        self.register_user()

        response = self.client.post(
            self.register_url,
            {
                "username": "anotherstudent",
                "email": "TESTSTUDENT@example.com",
                "password": self.password,
                "password_confirm": self.password,
                "role": "student",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_login_returns_tokens(self):
        self.register_user()

        user = User.objects.get(username="teststudent")
        verification = user.email_verification
        verification.is_verified = True
        verification.save(update_fields=["is_verified"])

        response = self.client.post(
            self.login_url,
            {
                "username": "teststudent",
                "password": self.password,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)

    def test_login_allows_unverified_student_email(self):
        self.register_user()

        response = self.client.post(
            self.login_url,
            {
                "username": "teststudent",
                "password": self.password,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)

    def test_authenticated_user_can_access_profile(self):
        self.register_user()

        login = self.client.post(
            self.login_url,
            {
                "username": "teststudent",
                "password": self.password,
            },
            format="json",
        )

        self.assertEqual(login.status_code, status.HTTP_200_OK)
        access_token = login.data["access"]

        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {access_token}"
        )

        response = self.client.get(self.me_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            response.data["role"],
            "student",
        )

    def test_unauthenticated_user_cannot_access_profile(self):
        response = self.client.get(self.me_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_refresh_token_returns_new_access_token(self):
        self.register_user()

        login = self.client.post(
            self.login_url,
            {
                "username": "teststudent",
                "password": self.password,
            },
            format="json",
        )

        self.assertEqual(login.status_code, status.HTTP_200_OK)
        refresh_token = login.data["refresh"]

        response = self.client.post(
            self.refresh_url,
            {"refresh": refresh_token},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertIn("access", response.data)

class RolePermissionTests(TestCase):

    def setUp(self):
        self.student = User.objects.create_user(
            username="permission_student",
            password="TestPassword@2026",
        )
        UserProfile.objects.create(
            user=self.student,
            role=UserProfile.Role.STUDENT,
        )

        self.employer = User.objects.create_user(
            username="permission_employer",
            password="TestPassword@2026",
        )
        UserProfile.objects.create(
            user=self.employer,
            role=UserProfile.Role.EMPLOYER,
        )

        self.university = User.objects.create_user(
            username="permission_university",
            password="TestPassword@2026",
        )
        university_profile = UserProfile.objects.create(
            user=self.university,
            role=UserProfile.Role.UNIVERSITY,
        )
        UniversityProfile.objects.create(
            user_profile=university_profile,
            institution_name="Test University",
            is_verified=True,
        )

    def check_permission(self, permission_class, user):
        request = SimpleNamespace(user=user)
        return permission_class().has_permission(request, None)

    def test_student_access_is_role_restricted(self):
        self.assertTrue(
            self.check_permission(IsStudent, self.student)
        )
        self.assertFalse(
            self.check_permission(IsStudent, self.employer)
        )

    def test_employer_access_is_role_restricted(self):
        self.assertTrue(
            self.check_permission(IsEmployer, self.employer)
        )
        self.assertFalse(
            self.check_permission(IsEmployer, self.student)
        )

    def test_university_access_is_role_restricted(self):
        self.assertTrue(
            self.check_permission(IsUniversity, self.university)
        )
        self.assertFalse(
            self.check_permission(IsUniversity, self.employer)
        )

    def test_combined_student_university_permission(self):
        self.assertTrue(
            self.check_permission(
                IsStudentOrUniversity,
                self.student,
            )
        )
        self.assertTrue(
            self.check_permission(
                IsStudentOrUniversity,
                self.university,
            )
        )
        self.assertFalse(
            self.check_permission(
                IsStudentOrUniversity,
                self.employer,
            )
        )

    def test_admin_permission_requires_staff_account(self):
        admin = User.objects.create_user(
            username="permission_admin",
            password="TestPassword@2026",
            is_staff=True,
        )

        self.assertTrue(
            self.check_permission(IsCareerAdmin, admin)
        )
        self.assertFalse(
            self.check_permission(IsCareerAdmin, self.student)
        )

    def test_user_without_profile_is_denied(self):
        user = User.objects.create_user(
            username="no_profile",
            password="TestPassword@2026",
        )

        self.assertFalse(
            self.check_permission(IsStudent, user)
        )

    def test_anonymous_user_is_denied(self):
        self.assertFalse(
            self.check_permission(IsStudent, AnonymousUser())
        )

class RecordOwnershipTests(TestCase):

    def setUp(self):
        self.student_user = self.create_user(
            "owner_student", UserProfile.Role.STUDENT
        )
        self.other_student_user = self.create_user(
            "other_student", UserProfile.Role.STUDENT
        )

        self.employer_user = self.create_user(
            "owner_employer", UserProfile.Role.EMPLOYER
        )
        self.other_employer_user = self.create_user(
            "other_employer", UserProfile.Role.EMPLOYER
        )

        self.university_user = self.create_user(
            "owner_university", UserProfile.Role.UNIVERSITY
        )
        self.other_university_user = self.create_user(
            "other_university", UserProfile.Role.UNIVERSITY
        )

        self.university = UniversityProfile.objects.create(
            user_profile=self.university_user.career_profile,
            institution_name="University One",
        )

        self.other_university = UniversityProfile.objects.create(
            user_profile=self.other_university_user.career_profile,
            institution_name="University Two",
        )

        self.student = StudentProfile.objects.create(
            user_profile=self.student_user.career_profile,
            university=self.university,
        )

        self.other_student = StudentProfile.objects.create(
            user_profile=self.other_student_user.career_profile,
            university=self.other_university,
        )

        self.employer = EmployerProfile.objects.create(
            user_profile=self.employer_user.career_profile,
            company_name="Company One",
        )

        self.other_employer = EmployerProfile.objects.create(
            user_profile=self.other_employer_user.career_profile,
            company_name="Company Two",
        )

        self.skill = Skill.objects.create(name="Python")

        self.student_skill = StudentSkill.objects.create(
            student=self.student,
            skill=self.skill,
            level=70,
        )

        self.other_student_skill = StudentSkill.objects.create(
            student=self.other_student,
            skill=self.skill,
            level=50,
        )

        self.vacancy = Vacancy.objects.create(
            employer=self.employer,
            title="Python Developer",
            description="Python development position.",
        )

        self.other_vacancy = Vacancy.objects.create(
            employer=self.other_employer,
            title="Junior Developer",
            description="Junior development position.",
        )

        self.vacancy_skill = VacancySkill.objects.create(
            vacancy=self.vacancy,
            skill=self.skill,
            target_level=80,
        )

        self.application = JobApplication.objects.create(
            student=self.student,
            vacancy=self.vacancy,
        )

        self.other_application = JobApplication.objects.create(
            student=self.other_student,
            vacancy=self.other_vacancy,
        )

        self.document = StudentDocument.objects.create(
            student=self.student,
            document_type=StudentDocument.DocumentType.CV,
            original_filename="student_cv.pdf",
            storage_key="documents/student_cv.pdf",
        )

        self.other_document = StudentDocument.objects.create(
            student=self.other_student,
            document_type=StudentDocument.DocumentType.CV,
            original_filename="other_cv.pdf",
            storage_key="documents/other_cv.pdf",
        )

        self.analysis = IntelligenceAnalysis.objects.create(
            analysis_type=IntelligenceAnalysis.AnalysisType.CAREER_MATCH,
            student=self.student,
            created_by=self.student_user,
        )

        self.other_analysis = IntelligenceAnalysis.objects.create(
            analysis_type=IntelligenceAnalysis.AnalysisType.CAREER_MATCH,
            student=self.other_student,
            created_by=self.other_student_user,
        )

    def create_user(self, username, role):
        user = User.objects.create_user(
            username=username,
            password="TestPassword@2026",
        )

        UserProfile.objects.create(
            user=user,
            role=role,
        )

        return user

    def can_access(self, permission_class, user, obj):
        request = SimpleNamespace(user=user)

        return permission_class().has_object_permission(
            request,
            None,
            obj,
        )

    def test_student_can_access_own_records(self):
        self.assertTrue(
            self.can_access(
                IsStudentRecordOwner, self.student_user, self.student
            )
        )
        self.assertTrue(
            self.can_access(
                IsStudentRecordOwner, self.student_user, self.student_skill
            )
        )
        self.assertTrue(
            self.can_access(
                IsStudentRecordOwner, self.student_user, self.document
            )
        )
        self.assertTrue(
            self.can_access(
                IsStudentRecordOwner, self.student_user, self.application
            )
        )
        self.assertTrue(
            self.can_access(
                IsStudentRecordOwner, self.student_user, self.analysis
            )
        )

    def test_student_cannot_access_another_students_records(self):
        self.assertFalse(
            self.can_access(
                IsStudentRecordOwner, self.student_user, self.other_student
            )
        )
        self.assertFalse(
            self.can_access(
                IsStudentRecordOwner, self.student_user, self.other_student_skill
            )
        )
        self.assertFalse(
            self.can_access(
                IsStudentRecordOwner, self.student_user, self.other_document
            )
        )
        self.assertFalse(
            self.can_access(
                IsStudentRecordOwner, self.student_user, self.other_application
            )
        )
        self.assertFalse(
            self.can_access(
                IsStudentRecordOwner, self.student_user, self.other_analysis
            )
        )

    def test_employer_can_access_own_recruitment_records(self):
        self.assertTrue(
            self.can_access(
                IsEmployerRecordOwner, self.employer_user, self.employer
            )
        )
        self.assertTrue(
            self.can_access(
                IsEmployerRecordOwner, self.employer_user, self.vacancy
            )
        )
        self.assertTrue(
            self.can_access(
                IsEmployerRecordOwner, self.employer_user, self.vacancy_skill
            )
        )
        self.assertTrue(
            self.can_access(
                IsEmployerRecordOwner, self.employer_user, self.application
            )
        )

    def test_employer_cannot_access_another_employers_records(self):
        self.assertFalse(
            self.can_access(
                IsEmployerRecordOwner, self.employer_user, self.other_employer
            )
        )
        self.assertFalse(
            self.can_access(
                IsEmployerRecordOwner, self.employer_user, self.other_vacancy
            )
        )
        self.assertFalse(
            self.can_access(
                IsEmployerRecordOwner, self.employer_user, self.other_application
            )
        )

    def test_employer_cannot_access_private_student_analysis(self):
        self.assertFalse(
            self.can_access(
                IsEmployerRecordOwner, self.employer_user, self.analysis
            )
        )

    def test_university_can_access_own_profile_and_linked_students(self):
        self.assertTrue(
            self.can_access(
                IsUniversityRecordOwner, self.university_user, self.university
            )
        )
        self.assertTrue(
            self.can_access(
                IsUniversityRecordOwner, self.university_user, self.student
            )
        )

    def test_university_cannot_access_unlinked_students(self):
        self.assertFalse(
            self.can_access(
                IsUniversityRecordOwner,
                self.university_user,
                self.other_student,
            )
        )

    def test_university_cannot_access_private_student_documents(self):
        self.assertFalse(
            self.can_access(
                IsUniversityRecordOwner,
                self.university_user,
                self.document,
            )
        )

    def test_university_cannot_access_another_university_profile(self):
        self.assertFalse(
            self.can_access(
                IsUniversityRecordOwner,
                self.university_user,
                self.other_university,
            )
        )

    def test_admin_can_access_records(self):
        admin = User.objects.create_superuser(
            username="ownership_admin",
            email="admin@example.com",
            password="AdminPassword@2026",
        )

        self.assertTrue(
            IsStudentRecordOwner().has_permission(
                SimpleNamespace(user=admin), None
            )
        )

        self.assertTrue(
            self.can_access(
                IsStudentRecordOwner,
                admin,
                self.other_student,
            )
        )


class StudentProfileEndpointTests(TestCase):
    """Test the actual student profile HTTP endpoints."""

    def setUp(self):
        self.client = APIClient()
        self.url = "/api/student/profile/"
        self.password = "CareerTest@2026Secure"

        self.student_user = self.create_student(
            "profile_student"
        )
        self.other_student_user = self.create_student(
            "other_student"
        )

        self.employer_user = User.objects.create_user(
            username="profile_employer",
            email="employer@example.com",
            password=self.password,
        )
        employer_profile = UserProfile.objects.create(
            user=self.employer_user,
            role=UserProfile.Role.EMPLOYER,
        )
        EmployerProfile.objects.create(
            user_profile=employer_profile,
            company_name="Test Company",
        )

        self.student = self.student_user.career_profile.student_profile

    def create_student(self, username):
        user = User.objects.create_user(
            username=username,
            email=f"{username}@example.com",
            password=self.password,
        )

        profile = UserProfile.objects.create(
            user=user,
            role=UserProfile.Role.STUDENT,
        )

        StudentProfile.objects.create(
            user_profile=profile,
        )

        return user

    def test_unauthenticated_user_cannot_access_profile(self):
        response = self.client.get(self.url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_student_can_retrieve_own_profile(self):
        self.client.force_authenticate(
            user=self.student_user
        )

        response = self.client.get(self.url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(response.data["id"], self.student.id)

    def test_student_can_update_own_profile(self):
        self.client.force_authenticate(
            user=self.student_user
        )

        response = self.client.patch(
            self.url,
            {
                "programme": "Computer Science",
                "education_level": "Undergraduate",
                "location": "Kenya",
                "bio": "Interested in software engineering.",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.student.refresh_from_db()

        self.assertEqual(
            self.student.programme,
            "Computer Science",
        )
        self.assertEqual(
            self.student.education_level,
            "Undergraduate",
        )
        self.assertEqual(
            self.student.location,
            "Kenya",
        )

    def test_student_can_join_a_verified_university(self):
        university_user = User.objects.create_user(
            username="verified_profile_university",
            email="verified@example.com",
            password=self.password,
        )
        university_user_profile = UserProfile.objects.create(
            user=university_user,
            role=UserProfile.Role.UNIVERSITY,
        )
        university = UniversityProfile.objects.create(
            user_profile=university_user_profile,
            institution_name="Verified Test University",
            is_verified=True,
        )

        self.client.force_authenticate(user=self.student_user)

        response = self.client.patch(
            self.url,
            {"university": university.id},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.student.refresh_from_db()
        self.assertEqual(self.student.university_id, university.id)

    def test_student_cannot_join_an_unverified_university(self):
        university_user = User.objects.create_user(
            username="unverified_profile_university",
            email="unverified@example.com",
            password=self.password,
        )
        university_user_profile = UserProfile.objects.create(
            user=university_user,
            role=UserProfile.Role.UNIVERSITY,
        )
        university = UniversityProfile.objects.create(
            user_profile=university_user_profile,
            institution_name="Unverified Test University",
        )

        self.client.force_authenticate(user=self.student_user)

        response = self.client.patch(
            self.url,
            {"university": university.id},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

        self.student.refresh_from_db()
        self.assertIsNone(self.student.university)

    def test_student_can_leave_their_university(self):
        university_user = User.objects.create_user(
            username="clear_profile_university",
            email="clear@example.com",
            password=self.password,
        )
        university_user_profile = UserProfile.objects.create(
            user=university_user,
            role=UserProfile.Role.UNIVERSITY,
        )
        university = UniversityProfile.objects.create(
            user_profile=university_user_profile,
            institution_name="University To Leave",
            is_verified=True,
        )

        self.student.university = university
        self.student.save(update_fields=["university"])

        self.client.force_authenticate(user=self.student_user)

        response = self.client.patch(
            self.url,
            {"university": None},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.student.refresh_from_db()
        self.assertIsNone(self.student.university)
    def test_student_cannot_access_another_students_profile(self):
        self.client.force_authenticate(
            user=self.other_student_user
        )

        # The endpoint only returns the authenticated
        # student's own profile.
        response = self.client.get(self.url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertNotEqual(
            response.data["id"],
            self.student.id,
        )

    def test_employer_cannot_access_student_profile_endpoint(self):
        self.client.force_authenticate(
            user=self.employer_user
        )

        response = self.client.get(self.url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

class StudentSkillsEndpointTests(TestCase):
    """Test student skills catalogue and ownership-protected endpoints."""

    def setUp(self):
        self.client = APIClient()

        self.catalogue_url = "/api/skills/"
        self.skills_url = "/api/student/skills/"

        self.password = "CareerTest@2026Secure"

        self.student_user = self.create_student("skills_student")
        self.other_student_user = self.create_student("other_skills_student")

        self.employer_user = User.objects.create_user(
            username="skills_employer",
            password=self.password,
        )
        UserProfile.objects.create(
            user=self.employer_user,
            role=UserProfile.Role.EMPLOYER,
        )

        self.python = Skill.objects.create(
            name="Python",
            category="Programming",
            description="Python programming language.",
            is_active=True,
        )

        self.sql = Skill.objects.create(
            name="SQL",
            category="Database",
            description="Database querying language.",
            is_active=True,
        )

        self.inactive_skill = Skill.objects.create(
            name="Inactive Skill",
            category="Other",
            is_active=False,
        )

        self.student = self.student_user.career_profile.student_profile
        self.other_student = (
            self.other_student_user.career_profile.student_profile
        )

        self.student_skill = StudentSkill.objects.create(
            student=self.student,
            skill=self.python,
            level=70,
        )

        self.other_student_skill = StudentSkill.objects.create(
            student=self.other_student,
            skill=self.sql,
            level=50,
        )

    def create_student(self, username):
        user = User.objects.create_user(
            username=username,
            password=self.password,
        )

        profile = UserProfile.objects.create(
            user=user,
            role=UserProfile.Role.STUDENT,
        )

        StudentProfile.objects.create(
            user_profile=profile,
        )

        return user

    def authenticate_student(self):
        self.client.force_authenticate(user=self.student_user)

    def test_unauthenticated_user_can_access_public_catalogue(self):
        response = self.client.get(self.catalogue_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )
    def test_authenticated_user_can_view_active_skill_catalogue(self):
        self.authenticate_student()

        response = self.client.get(self.catalogue_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        returned_ids = [item["id"] for item in response.data]

        self.assertIn(self.python.id, returned_ids)
        self.assertIn(self.sql.id, returned_ids)
        self.assertNotIn(self.inactive_skill.id, returned_ids)

    def test_student_can_view_own_skills(self):
        self.authenticate_student()

        response = self.client.get(self.skills_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        returned_ids = [item["id"] for item in response.data]

        self.assertIn(self.student_skill.id, returned_ids)
        self.assertNotIn(self.other_student_skill.id, returned_ids)

    def test_student_can_add_skill(self):
        self.authenticate_student()

        response = self.client.post(
            self.skills_url,
            {
                "skill": self.sql.id,
                "level": 65,
                "evidence_description": "Used SQL in a university project.",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        new_skill = StudentSkill.objects.get(
            student=self.student,
            skill=self.sql,
        )

        self.assertEqual(new_skill.level, 65)
        self.assertFalse(new_skill.verified)
        self.assertEqual(
            new_skill.source,
            StudentSkill.Source.SELF_REPORTED,
        )

    def test_student_cannot_add_duplicate_skill(self):
        self.authenticate_student()

        response = self.client.post(
            self.skills_url,
            {
                "skill": self.python.id,
                "level": 80,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.assertEqual(
            StudentSkill.objects.filter(
                student=self.student,
                skill=self.python,
            ).count(),
            1,
        )

    def test_student_cannot_add_inactive_skill(self):
        self.authenticate_student()

        response = self.client.post(
            self.skills_url,
            {
                "skill": self.inactive_skill.id,
                "level": 50,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_student_can_update_own_skill(self):
        self.authenticate_student()

        response = self.client.patch(
            f"{self.skills_url}{self.student_skill.id}/",
            {
                "level": 90,
                "evidence_description": "Completed an advanced Python project.",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.student_skill.refresh_from_db()

        self.assertEqual(self.student_skill.level, 90)
        self.assertEqual(
            self.student_skill.evidence_description,
            "Completed an advanced Python project.",
        )

    def test_student_cannot_change_verification_fields(self):
        self.authenticate_student()

        response = self.client.patch(
            f"{self.skills_url}{self.student_skill.id}/",
            {
                "level": 85,
                "verified": True,
                "source": StudentSkill.Source.EMPLOYER,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.student_skill.refresh_from_db()

        self.assertEqual(self.student_skill.level, 85)
        self.assertFalse(self.student_skill.verified)
        self.assertEqual(
            self.student_skill.source,
            StudentSkill.Source.SELF_REPORTED,
        )
        self.assertIsNone(self.student_skill.verified_by)

    def test_student_cannot_access_another_students_skill(self):
        self.authenticate_student()

        response = self.client.patch(
            f"{self.skills_url}{self.other_student_skill.id}/",
            {"level": 100},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

    def test_student_cannot_delete_another_students_skill(self):
        self.authenticate_student()

        response = self.client.delete(
            f"{self.skills_url}{self.other_student_skill.id}/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

        self.assertTrue(
            StudentSkill.objects.filter(
                pk=self.other_student_skill.id
            ).exists()
        )

    def test_student_can_delete_own_skill(self):
        self.authenticate_student()

        response = self.client.delete(
            f"{self.skills_url}{self.student_skill.id}/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_204_NO_CONTENT,
        )

        self.assertFalse(
            StudentSkill.objects.filter(
                pk=self.student_skill.id
            ).exists()
        )

    def test_employer_cannot_access_student_skills(self):
        self.client.force_authenticate(user=self.employer_user)

        response = self.client.get(self.skills_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

class StudentDocumentEndpointTests(TestCase):
    """Test secure student document upload, listing, download and deletion."""

    def setUp(self):
        self.client = APIClient()

        self.documents_url = "/api/student/documents/"
        self.temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp_dir.cleanup)

        self.storage_settings = override_settings(
            MEDIA_ROOT=self.temp_dir.name
        )
        self.storage_settings.enable()
        self.addCleanup(self.storage_settings.disable)

        self.password = "DocumentTest@2026Secure"

        self.student_user = self.create_student("document_student")
        self.other_student_user = self.create_student("other_document_student")

        self.employer_user = User.objects.create_user(
            username="document_employer",
            password=self.password,
        )
        UserProfile.objects.create(
            user=self.employer_user,
            role=UserProfile.Role.EMPLOYER,
        )

        self.student = (
            self.student_user.career_profile.student_profile
        )
        self.other_student = (
            self.other_student_user.career_profile.student_profile
        )

        self.other_document = StudentDocument.objects.create(
            student=self.other_student,
            document_type=StudentDocument.DocumentType.CV,
            original_filename="other_resume.pdf",
            storage_key="student_documents/other_resume.pdf",
            mime_type="application/pdf",
            size_bytes=100,
        )

    def create_student(self, username):
        user = User.objects.create_user(
            username=username,
            password=self.password,
        )

        profile = UserProfile.objects.create(
            user=user,
            role=UserProfile.Role.STUDENT,
        )

        StudentProfile.objects.create(
            user_profile=profile,
        )

        return user

    def authenticate_student(self):
        self.client.force_authenticate(user=self.student_user)

    def make_pdf(self, filename="resume.pdf"):
        return SimpleUploadedFile(
            filename,
            b"%PDF-1.7\nTest PDF document content",
            content_type="application/pdf",
        )

    def make_docx(self, filename="transcript.docx"):
        buffer = io.BytesIO()

        with zipfile.ZipFile(buffer, "w") as archive:
            archive.writestr(
                "[Content_Types].xml",
                "<Types></Types>",
            )
            archive.writestr(
                "word/document.xml",
                "<document></document>",
            )

        return SimpleUploadedFile(
            filename,
            buffer.getvalue(),
            content_type=(
                "application/vnd.openxmlformats-officedocument."
                "wordprocessingml.document"
            ),
        )

    def test_unauthenticated_user_cannot_list_documents(self):
        response = self.client.get(self.documents_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_employer_cannot_access_student_documents(self):
        self.client.force_authenticate(user=self.employer_user)

        response = self.client.get(self.documents_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_student_can_upload_pdf(self):
        self.authenticate_student()

        response = self.client.post(
            self.documents_url,
            {
                "document_type": "cv",
                "file": self.make_pdf(),
            },
            format="multipart",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        document = StudentDocument.objects.get(
            student=self.student,
        )

        self.assertEqual(document.document_type, "cv")
        self.assertEqual(document.extraction_status, "failed")
        self.assertEqual(document.review_status, "pending")
        self.assertEqual(document.extracted_data["text"], "")
        self.assertIsNotNone(document.extracted_data["error"])

        self.assertTrue(
            (Path(settings.MEDIA_ROOT) / document.storage_key).is_file()
        )

    @patch("api.views.extract_document")
    def test_cv_upload_automatically_saves_detected_skills(
        self, mock_extract_document
    ):
        self.authenticate_student()

        cv_text = (
            "Developed applications using Python, Django, "
            "JavaScript and React. Used Git for version control."
        )

        mock_extract_document.return_value = {
            "text": cv_text,
            "page_count": 1,
            "character_count": len(cv_text),
            "metadata": {},
            "truncated": False,
            "is_empty": False,
            "requires_ocr": False,
            "format": "pdf",
        }

        # Ensure the required skills exist in the catalogue.
        skill_names = ["Python", "Django", "JavaScript", "React", "Git"]

        for name in skill_names:
            Skill.objects.get_or_create(
                name=name,
                defaults={
                    "category": "Programming",
                    "is_active": True,
                },
            )

        response = self.client.post(
            self.documents_url,
            {
                "document_type": "cv",
                "file": self.make_pdf(),
            },
            format="multipart",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        records = StudentSkill.objects.filter(
            student=self.student,
            skill__name__in=skill_names,
        ).select_related("skill")

        self.assertEqual(records.count(), 5)

        for record in records:
            self.assertEqual(
                record.source,
                StudentSkill.Source.CV_EXTRACTED,
            )
            self.assertIsNone(record.level)
            self.assertFalse(record.verified)
            self.assertTrue(record.evidence_description)

        # Upload the same CV again: no duplicate skill records.
        response = self.client.post(
            self.documents_url,
            {
                "document_type": "cv",
                "file": self.make_pdf("second_resume.pdf"),
            },
            format="multipart",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        self.assertEqual(
            StudentSkill.objects.filter(
                student=self.student,
                skill__name__in=skill_names,
            ).count(),
            5,
        )



    def test_student_can_upload_docx(self):
        self.authenticate_student()

        response = self.client.post(
            self.documents_url,
            {
                "document_type": "transcript",
                "file": self.make_docx(),
            },
            format="multipart",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        document = StudentDocument.objects.get(
            student=self.student,
        )

        self.assertEqual(document.document_type, "transcript")
        self.assertTrue(
            (Path(settings.MEDIA_ROOT) / document.storage_key).is_file()
        )

    def test_upload_requires_a_file(self):
        self.authenticate_student()

        response = self.client.post(
            self.documents_url,
            {"document_type": "cv"},
            format="multipart",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_upload_rejects_unsupported_extension(self):
        self.authenticate_student()

        response = self.client.post(
            self.documents_url,
            {
                "document_type": "cv",
                "file": SimpleUploadedFile(
                    "resume.exe",
                    b"not a document",
                ),
            },
            format="multipart",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_upload_rejects_invalid_pdf_content(self):
        self.authenticate_student()

        response = self.client.post(
            self.documents_url,
            {
                "document_type": "cv",
                "file": SimpleUploadedFile(
                    "fake.pdf",
                    b"this is not a PDF",
                ),
            },
            format="multipart",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_upload_rejects_invalid_docx_content(self):
        self.authenticate_student()

        response = self.client.post(
            self.documents_url,
            {
                "document_type": "transcript",
                "file": SimpleUploadedFile(
                    "fake.docx",
                    b"this is not a DOCX archive",
                ),
            },
            format="multipart",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_upload_rejects_files_larger_than_five_mb(self):
        self.authenticate_student()

        oversized_file = SimpleUploadedFile(
            "large.pdf",
            b"%PDF-" + (b"A" * (5 * 1024 * 1024)),
        )

        response = self.client.post(
            self.documents_url,
            {
                "document_type": "cv",
                "file": oversized_file,
            },
            format="multipart",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_student_can_list_only_own_documents(self):
        self.authenticate_student()

        self.client.post(
            self.documents_url,
            {
                "document_type": "cv",
                "file": self.make_pdf(),
            },
            format="multipart",
        )

        response = self.client.get(self.documents_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        returned_ids = [item["id"] for item in response.data]

        self.assertEqual(len(returned_ids), 1)
        self.assertNotIn(self.other_document.id, returned_ids)

    def test_student_can_download_own_document(self):
        self.authenticate_student()

        upload_response = self.client.post(
            self.documents_url,
            {
                "document_type": "cv",
                "file": self.make_pdf(),
            },
            format="multipart",
        )

        document_id = upload_response.data["document"]["id"]

        response = self.client.get(
            f"{self.documents_url}{document_id}/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            response["Content-Disposition"].split(";")[0],
            "attachment",
        )

        for resource_closer in response._resource_closers:
            resource_closer()
    def test_student_cannot_delete_another_students_document(self):
        self.authenticate_student()

        response = self.client.delete(
            f"{self.documents_url}{self.other_document.id}/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

        self.assertTrue(
            StudentDocument.objects.filter(
                pk=self.other_document.id
            ).exists()
        )

    def test_student_can_delete_own_document_and_file(self):
        self.authenticate_student()

        upload_response = self.client.post(
            self.documents_url,
            {
                "document_type": "cv",
                "file": self.make_pdf(),
            },
            format="multipart",
        )

        document_id = upload_response.data["document"]["id"]

        document = StudentDocument.objects.get(pk=document_id)
        file_path = Path(settings.MEDIA_ROOT) / document.storage_key

        self.assertTrue(file_path.is_file())

        response = self.client.delete(
            f"{self.documents_url}{document_id}/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_204_NO_CONTENT,
        )

        self.assertFalse(
            StudentDocument.objects.filter(pk=document_id).exists()
        )
        self.assertFalse(file_path.exists())

    def test_download_returns_404_when_file_is_missing(self):
        self.authenticate_student()

        missing_document = StudentDocument.objects.create(
            student=self.student,
            document_type=StudentDocument.DocumentType.CV,
            original_filename="missing.pdf",
            storage_key="student_documents/missing.pdf",
            mime_type="application/pdf",
            size_bytes=100,
        )

        response = self.client.get(
            f"{self.documents_url}{missing_document.id}/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

class PublicVacancyBrowsingTests(TestCase):
    def setUp(self):
        from datetime import timedelta
        from django.utils import timezone

        employer_user = User.objects.create_user(
            username="public_test_employer",
            password="TestPassword@2026",
        )
        employer_profile = UserProfile.objects.create(
            user=employer_user,
            role=UserProfile.Role.EMPLOYER,
        )
        employer = EmployerProfile.objects.create(
            user_profile=employer_profile,
            company_name="Public Test Company",
        )

        self.active_vacancy = Vacancy.objects.create(
            employer=employer,
            title="Active Python Developer",
            description="A currently available position.",
            status=Vacancy.Status.ACTIVE,
        )

        self.draft_vacancy = Vacancy.objects.create(
            employer=employer,
            title="Draft Python Developer",
            description="A vacancy that is not published.",
            status=Vacancy.Status.DRAFT,
        )

        self.expired_vacancy = Vacancy.objects.create(
            employer=employer,
            title="Expired Python Developer",
            description="A vacancy whose closing date has passed.",
            status=Vacancy.Status.ACTIVE,
            closing_date=timezone.localdate() - timedelta(days=1),
        )

        self.client = APIClient()

    def test_guest_can_view_only_active_non_expired_vacancies(self):
        response = self.client.get("/api/student/vacancies/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        returned_titles = [
            vacancy["title"] for vacancy in response.data
        ]

        self.assertIn("Active Python Developer", returned_titles)
        self.assertNotIn("Draft Python Developer", returned_titles)
        self.assertNotIn("Expired Python Developer", returned_titles)

class PublicCareerBrowsingTests(TestCase):
    def setUp(self):
        Career.objects.create(
            title="Active Data Analyst",
            industry="Technology",
            description="Analyse and interpret data.",
            education_level="Bachelor's degree",
            is_active=True,
        )

        Career.objects.create(
            title="Inactive Software Developer",
            industry="Technology",
            description="Develop software applications.",
            education_level="Bachelor's degree",
            is_active=False,
        )

        self.client = APIClient()

    def test_guest_can_view_only_active_careers(self):
        response = self.client.get("/api/careers/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        returned_titles = [
            career["title"] for career in response.data
        ]

        self.assertIn("Active Data Analyst", returned_titles)
        self.assertNotIn("Inactive Software Developer", returned_titles)

        active_career = response.data[0]
        self.assertIn("industry", active_career)
        self.assertIn("description", active_career)
        self.assertIn("skill_requirements", active_career)



class ApplicationWorkflowTests(TestCase):

    def setUp(self):
        self.client = APIClient()

        self.student_user = self.create_user("workflow_student", UserProfile.Role.STUDENT)
        self.other_student_user = self.create_user("workflow_other_student", UserProfile.Role.STUDENT)
        self.student_user.email = "student@example.test"
        self.student_user.save(update_fields=["email"])
        self.employer_user = self.create_user("workflow_employer", UserProfile.Role.EMPLOYER)
        self.other_employer_user = self.create_user("workflow_other_employer", UserProfile.Role.EMPLOYER)

        self.student = StudentProfile.objects.create(
            user_profile=self.student_user.career_profile,
        )
        self.other_student = StudentProfile.objects.create(
            user_profile=self.other_student_user.career_profile,
        )

        self.employer = EmployerProfile.objects.create(
            user_profile=self.employer_user.career_profile,
            company_name="Workflow Company",
        )
        self.other_employer = EmployerProfile.objects.create(
            user_profile=self.other_employer_user.career_profile,
            company_name="Other Workflow Company",
        )

        self.vacancy = Vacancy.objects.create(
            employer=self.employer,
            title="Backend Developer",
            description="Backend development role.",
            status=Vacancy.Status.ACTIVE,
        )

        self.second_vacancy = Vacancy.objects.create(
            employer=self.employer,
            title="Junior Developer",
            description="Junior development role.",
            status=Vacancy.Status.ACTIVE,
        )

        self.other_vacancy = Vacancy.objects.create(
            employer=self.other_employer,
            title="Software Developer",
            description="Other company role.",
            status=Vacancy.Status.ACTIVE,
        )

        self.application = JobApplication.objects.create(
            student=self.student,
            vacancy=self.vacancy,
        )
        self.other_application = JobApplication.objects.create(
            student=self.other_student,
            vacancy=self.other_vacancy,
        )

    def create_user(self, username, role):
        user = get_user_model().objects.create_user(
            username=username,
            password="TestPassword@2026",
        )
        UserProfile.objects.create(user=user, role=role)
        return user

    def test_student_can_apply_for_active_vacancy(self):
        self.client.force_authenticate(user=self.student_user)

        response = self.client.post(
            "/api/student/applications/",
            {
                "vacancy": self.second_vacancy.id,
                "cover_letter": "I am interested in this opportunity.",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            JobApplication.objects.filter(
                student=self.student,
                vacancy=self.second_vacancy,
            ).exists()
        )

    def test_student_cannot_apply_twice(self):
        self.client.force_authenticate(user=self.student_user)

        response = self.client.post(
            "/api/student/applications/",
            {"vacancy": self.vacancy.id},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_student_sees_only_own_applications(self):
        self.client.force_authenticate(user=self.student_user)

        response = self.client.get("/api/student/applications/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["id"], self.application.id)

    def test_employer_sees_only_applications_for_own_vacancies(self):
        self.client.force_authenticate(user=self.employer_user)

        response = self.client.get("/api/employer/applications/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["id"], self.application.id)

    def test_employer_can_update_application_status(self):
        self.client.force_authenticate(user=self.employer_user)

        response = self.client.patch(
            f"/api/employer/applications/{self.application.id}/",
            {"status": "reviewing"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.application.refresh_from_db()
        self.assertEqual(self.application.status, "reviewing")
        notification = Notification.objects.get(
            student=self.student,
            application=self.application,
        )
        self.assertEqual(notification.title, "Application status updated")
        self.assertIn("Reviewing", notification.message)

    @override_settings(DEFAULT_FROM_EMAIL="no-reply@example.test")
    def test_employer_status_change_sends_student_email(self):
        self.client.force_authenticate(user=self.employer_user)

        with patch("api.views.send_mail") as mocked_send_mail:
            response = self.client.patch(
                f"/api/employer/applications/{self.application.id}/",
                {"status": "reviewing"},
                format="json",
            )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        mocked_send_mail.assert_called_once()

        email_arguments = mocked_send_mail.call_args.kwargs
        self.assertEqual(
            email_arguments["recipient_list"],
            ["student@example.test"],
        )
        self.assertIn("Backend Developer", email_arguments["message"])
        self.assertIn("Reviewing", email_arguments["message"])

    def test_unchanged_application_status_does_not_send_duplicate_email(self):
        self.application.status = "reviewing"
        self.application.save(update_fields=["status"])

        self.client.force_authenticate(user=self.employer_user)

        with patch("api.views.send_mail") as mocked_send_mail:
            response = self.client.patch(
                f"/api/employer/applications/{self.application.id}/",
                {"status": "reviewing"},
                format="json",
            )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        mocked_send_mail.assert_not_called()
    def test_employer_cannot_update_another_employers_application(self):
        self.client.force_authenticate(user=self.employer_user)

        response = self.client.patch(
            f"/api/employer/applications/{self.other_application.id}/",
            {"status": "reviewing"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)






    def test_student_sees_only_own_notifications(self):
        own_notification = Notification.objects.create(
            student=self.student,
            application=self.application,
            title="Application update",
            message="Your application is under review.",
        )
        Notification.objects.create(
            student=self.other_student,
            application=self.other_application,
            title="Other update",
            message="Another student's notification.",
        )

        self.client.force_authenticate(user=self.student_user)
        response = self.client.get("/api/student/notifications/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["id"], own_notification.id)

    def test_student_can_mark_own_notification_as_read(self):
        notification = Notification.objects.create(
            student=self.student,
            application=self.application,
            title="Application update",
            message="Your application is under review.",
        )

        self.client.force_authenticate(user=self.student_user)
        response = self.client.patch(
            f"/api/student/notifications/{notification.id}/",
            {},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        notification.refresh_from_db()
        self.assertTrue(notification.is_read)

    def test_student_cannot_mark_another_students_notification_as_read(self):
        notification = Notification.objects.create(
            student=self.other_student,
            application=self.other_application,
            title="Application update",
            message="Another student's notification.",
        )

        self.client.force_authenticate(user=self.student_user)
        response = self.client.patch(
            f"/api/student/notifications/{notification.id}/",
            {},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)






class UniversityAnalyticsEndpointTests(TestCase):
    """Test institution-scoped university dashboard analytics."""

    def setUp(self):
        self.client = APIClient()

        self.university_user = self.create_user(
            "analytics_university_one", UserProfile.Role.UNIVERSITY
        )
        self.other_university_user = self.create_user(
            "analytics_university_two", UserProfile.Role.UNIVERSITY
        )
        self.student_user = self.create_user(
            "analytics_student_one", UserProfile.Role.STUDENT
        )
        self.other_student_user = self.create_user(
            "analytics_student_two", UserProfile.Role.STUDENT
        )

        self.university = UniversityProfile.objects.create(
            user_profile=self.university_user.career_profile,
            institution_name="Analytics University One",
            is_verified=True,
        )
        self.other_university = UniversityProfile.objects.create(
            user_profile=self.other_university_user.career_profile,
            institution_name="Analytics University Two",
            is_verified=True,
        )

        self.student = StudentProfile.objects.create(
            user_profile=self.student_user.career_profile,
            university=self.university,
            programme="Computer Science",
            education_level="Undergraduate",
            graduation_year=2027,
        )
        self.other_student = StudentProfile.objects.create(
            user_profile=self.other_student_user.career_profile,
            university=self.other_university,
            programme="Information Technology",
            education_level="Undergraduate",
            graduation_year=2028,
        )

        self.skill = Skill.objects.create(
            name="Analytics Python",
            category="Programming",
        )
        self.second_skill = Skill.objects.create(
            name="Analytics SQL",
            category="Databases",
        )

        StudentSkill.objects.create(
            student=self.student,
            skill=self.skill,
            level=80,
            verified=True,
            source=StudentSkill.Source.EDUCATOR,
        )
        StudentSkill.objects.create(
            student=self.student,
            skill=self.second_skill,
            level=60,
            verified=False,
            source=StudentSkill.Source.SELF_REPORTED,
        )
        StudentSkill.objects.create(
            student=self.other_student,
            skill=self.skill,
            level=70,
            verified=True,
        )

        self.document = StudentDocument.objects.create(
            student=self.student,
            document_type=StudentDocument.DocumentType.CV,
            original_filename="analytics_student_cv.pdf",
            storage_key="documents/analytics_student_cv.pdf",
            extraction_status=StudentDocument.ExtractionStatus.COMPLETED,
            review_status=StudentDocument.ReviewStatus.VERIFIED,
        )
        self.second_document = StudentDocument.objects.create(
            student=self.student,
            document_type=StudentDocument.DocumentType.TRANSCRIPT,
            original_filename="analytics_student_transcript.pdf",
            storage_key="documents/analytics_student_transcript.pdf",
        )
        self.other_document = StudentDocument.objects.create(
            student=self.other_student,
            document_type=StudentDocument.DocumentType.CV,
            original_filename="other_university_cv.pdf",
            storage_key="documents/other_university_cv.pdf",
        )

        self.discovery = SkillDiscovery.objects.create(
            name="Analytics Cloud Computing",
            normalized_name="analytics cloud computing",
        )
        self.other_discovery = SkillDiscovery.objects.create(
            name="Other University Skill",
            normalized_name="other university skill",
        )

        # One discovery appearing in two documents must count only once.
        SkillDiscoveryOccurrence.objects.create(
            discovery=self.discovery,
            document=self.document,
        )
        SkillDiscoveryOccurrence.objects.create(
            discovery=self.discovery,
            document=self.second_document,
        )
        SkillDiscoveryOccurrence.objects.create(
            discovery=self.other_discovery,
            document=self.other_document,
        )

        self.employer_user = self.create_user(
            "analytics_employer", UserProfile.Role.EMPLOYER
        )
        self.employer = EmployerProfile.objects.create(
            user_profile=self.employer_user.career_profile,
            company_name="Analytics Test Employer",
        )
        self.vacancy = Vacancy.objects.create(
            employer=self.employer,
            title="Analytics Test Developer",
            description="A test vacancy.",
        )

        self.application = JobApplication.objects.create(
            student=self.student,
            vacancy=self.vacancy,
        )
        self.other_application = JobApplication.objects.create(
            student=self.other_student,
            vacancy=self.vacancy,
        )

        self.analysis = IntelligenceAnalysis.objects.create(
            analysis_type=IntelligenceAnalysis.AnalysisType.CAREER_MATCH,
            student=self.student,
            created_by=self.student_user,
        )
        self.other_analysis = IntelligenceAnalysis.objects.create(
            analysis_type=IntelligenceAnalysis.AnalysisType.JOB_MATCH,
            student=self.other_student,
            created_by=self.other_student_user,
        )

    def create_user(self, username, role):
        user = User.objects.create_user(
            username=username,
            password="TestPassword@2026",
        )
        UserProfile.objects.create(user=user, role=role)
        return user

    def get_analytics(self):
        self.client.force_authenticate(user=self.university_user)
        return self.client.get("/api/university/analytics/")

    def test_unauthenticated_user_cannot_access_analytics(self):
        response = self.client.get("/api/university/analytics/")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_non_university_user_cannot_access_analytics(self):
        self.client.force_authenticate(user=self.student_user)
        response = self.client.get("/api/university/analytics/")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_university_receives_its_own_analytics(self):
        response = self.get_analytics()

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        data = response.data
        summary = data["summary"]

        self.assertEqual(summary["total_students"], 1)
        self.assertEqual(summary["total_skill_records"], 2)
        self.assertEqual(summary["verified_skills"], 1)
        self.assertEqual(summary["unverified_skills"], 1)
        self.assertEqual(summary["total_documents"], 2)
        self.assertEqual(summary["total_applications"], 1)
        self.assertEqual(summary["total_analyses"], 1)
        self.assertEqual(summary["total_skill_discoveries"], 1)

    def test_analytics_excludes_other_university_records(self):
        response = self.get_analytics()

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        data = response.data

        programmes = {
            item["label"]: item["count"]
            for item in data["students_by_programme"]
        }
        self.assertEqual(programmes.get("Computer Science"), 1)
        self.assertNotIn("Information Technology", programmes)

        discoveries = {
            item["label"]: item["count"]
            for item in data["discoveries_by_status"]
        }
        self.assertEqual(discoveries.get("Pending review"), 1)

    def test_discovery_with_multiple_occurrences_is_counted_once(self):
        response = self.get_analytics()

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data["summary"]["total_skill_discoveries"],
            1,
        )

    def test_empty_university_returns_zero_counts_and_empty_groups(self):
        empty_user = self.create_user(
            "analytics_empty_university", UserProfile.Role.UNIVERSITY
        )
        UniversityProfile.objects.create(
            user_profile=empty_user.career_profile,
            institution_name="Empty Analytics University",
            is_verified=True,
        )

        self.client.force_authenticate(user=empty_user)
        response = self.client.get("/api/university/analytics/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["summary"]["total_students"], 0)
        self.assertEqual(response.data["summary"]["total_skill_records"], 0)
        self.assertEqual(response.data["summary"]["total_documents"], 0)
        self.assertEqual(response.data["summary"]["total_applications"], 0)
        self.assertEqual(response.data["summary"]["total_analyses"], 0)
        self.assertEqual(
            response.data["summary"]["total_skill_discoveries"], 0
        )
        self.assertEqual(response.data["students_by_programme"], [])



class AdministratorPermissionSecurityTests(TestCase):
    def setUp(self):
        from django.contrib.auth import get_user_model
        from api.models import AdministratorProfile

        self.User = get_user_model()
        self.AdministratorProfile = AdministratorProfile

    def check_permission(self, permission_class, user):
        request = SimpleNamespace(user=user)
        return permission_class().has_permission(request, None)

    def test_superuser_auditor_does_not_automatically_get_permissions(self):
        from api.permissions import CanManageCareers

        user = self.User.objects.create_superuser(
            username="auditor_superuser",
            email="auditor@example.com",
            password="TestPassword@2026",
        )
        self.AdministratorProfile.objects.create(
            user=user,
            role=self.AdministratorProfile.Role.AUDITOR,
        )

        self.assertFalse(self.check_permission(CanManageCareers, user))

    def test_explicit_permission_grants_access(self):
        from django.contrib.auth.models import Permission
        from api.permissions import CanManageCareers

        user = self.User.objects.create_user(
            username="career_admin_test",
            password="TestPassword@2026",
        )
        self.AdministratorProfile.objects.create(
            user=user,
            role=self.AdministratorProfile.Role.CAREER_ADMIN,
        )
        permission = Permission.objects.get(
            content_type__app_label="api",
            codename="manage_careers",
        )
        user.user_permissions.add(permission)

        self.assertTrue(self.check_permission(CanManageCareers, user))

    def test_inactive_administrator_is_denied(self):
        from django.contrib.auth.models import Permission
        from api.permissions import CanManageCareers

        user = self.User.objects.create_user(
            username="inactive_career_admin",
            password="TestPassword@2026",
        )
        profile = self.AdministratorProfile.objects.create(
            user=user,
            role=self.AdministratorProfile.Role.CAREER_ADMIN,
            is_active=False,
        )
        permission = Permission.objects.get(
            content_type__app_label="api",
            codename="manage_careers",
        )
        user.user_permissions.add(permission)

        self.assertFalse(self.check_permission(CanManageCareers, user))

    def test_verified_system_owner_has_full_administrator_access(self):
        from api.models import SystemAdministration
        from api.permissions import CanManageCareers, CanManageAdministrators

        user = self.User.objects.create_user(
            username="system_owner_test",
            password="TestPassword@2026",
        )
        self.AdministratorProfile.objects.create(
            user=user,
            role=self.AdministratorProfile.Role.OWNER,
        )
        SystemAdministration.objects.create(owner=user)

        self.assertTrue(self.check_permission(CanManageCareers, user))
        self.assertTrue(self.check_permission(CanManageAdministrators, user))


class AdministratorServiceWorkflowTests(TestCase):
    def setUp(self):
        from django.contrib.auth import get_user_model
        from api.models import AdministratorProfile, SystemAdministration

        self.User = get_user_model()
        self.AdministratorProfile = AdministratorProfile
        self.SystemAdministration = SystemAdministration

        self.owner = self.User.objects.create_user(
            username="workflow_owner",
            password="TestPassword@2026",
        )
        self.AdministratorProfile.objects.create(
            user=self.owner,
            role=AdministratorProfile.Role.OWNER,
        )
        self.SystemAdministration.objects.create(owner=self.owner)

    def test_owner_can_appoint_career_administrator(self):
        from api.administrator_services import appoint_administrator
        from django.contrib.auth.models import Group

        user = self.User.objects.create_user(
            username="appointed_career_admin",
            password="TestPassword@2026",
        )

        profile = appoint_administrator(
            actor=self.owner,
            user=user,
            role=self.AdministratorProfile.Role.CAREER_ADMIN,
        )

        self.assertEqual(profile.role, self.AdministratorProfile.Role.CAREER_ADMIN)
        self.assertTrue(
            user.groups.filter(
                name="Career Intelligence: career_admin"
            ).exists()
        )
        self.assertTrue(
            Group.objects.filter(
                name="Career Intelligence: career_admin",
                permissions__codename="manage_careers",
            ).exists()
        )

    def test_owner_can_deactivate_administrator_without_removing_other_groups(self):
        from api.administrator_services import (
            appoint_administrator,
            deactivate_administrator,
        )
        from django.contrib.auth.models import Group

        user = self.User.objects.create_user(
            username="deactivated_admin",
            password="TestPassword@2026",
        )
        unrelated_group = Group.objects.create(name="Unrelated Existing Group")
        user.groups.add(unrelated_group)

        appoint_administrator(
            actor=self.owner,
            user=user,
            role=self.AdministratorProfile.Role.SUPPORT_ADMIN,
        )

        profile = deactivate_administrator(
            actor=self.owner,
            user=user,
        )

        profile.refresh_from_db()
        self.assertFalse(profile.is_active)
        self.assertTrue(user.groups.filter(pk=unrelated_group.pk).exists())
        self.assertFalse(
            user.groups.filter(
                name="Career Intelligence: support_admin"
            ).exists()
        )

    def test_owner_can_transfer_ownership_to_active_administrator(self):
        from api.administrator_services import transfer_system_ownership

        new_owner = self.User.objects.create_user(
            username="new_workflow_owner",
            password="TestPassword@2026",
        )
        new_profile = self.AdministratorProfile.objects.create(
            user=new_owner,
            role=self.AdministratorProfile.Role.CAREER_ADMIN,
        )

        record = transfer_system_ownership(
            actor=self.owner,
            new_owner=new_owner,
            confirmation="TRANSFER OWNERSHIP",
            current_password="TestPassword@2026",
        )

        record.refresh_from_db()
        old_profile = self.AdministratorProfile.objects.get(user=self.owner)
        new_profile.refresh_from_db()

        self.assertEqual(record.owner_id, new_owner.pk)
        self.assertEqual(old_profile.role, self.AdministratorProfile.Role.SUPER_ADMIN)
        self.assertEqual(new_profile.role, self.AdministratorProfile.Role.OWNER)
        self.assertTrue(
            self.owner.groups.filter(
                name="Career Intelligence: super_admin"
            ).exists()
        )

    def test_non_owner_cannot_appoint_administrator(self):
        from django.core.exceptions import ValidationError
        from api.administrator_services import appoint_administrator

        ordinary_user = self.User.objects.create_user(
            username="ordinary_workflow_user",
            password="TestPassword@2026",
        )
        target_user = self.User.objects.create_user(
            username="unauthorized_target",
            password="TestPassword@2026",
        )

        with self.assertRaises(ValidationError):
            appoint_administrator(
                actor=ordinary_user,
                user=target_user,
                role=self.AdministratorProfile.Role.AUDITOR,
            )

        self.assertFalse(
            self.AdministratorProfile.objects.filter(
                user=target_user
            ).exists()
        )


class AdministratorAPITests(TestCase):
    def setUp(self):
        from django.contrib.auth import get_user_model
        from rest_framework.test import APIClient
        from api.models import AdministratorProfile, SystemAdministration

        self.User = get_user_model()
        self.AdministratorProfile = AdministratorProfile
        self.client = APIClient()

        self.owner = self.User.objects.create_user(
            username="api_test_owner",
            email="api_owner@example.com",
            password="TestPassword@2026",
        )
        self.AdministratorProfile.objects.create(
            user=self.owner,
            role=AdministratorProfile.Role.OWNER,
        )
        SystemAdministration.objects.create(owner=self.owner)

        self.client.force_authenticate(user=self.owner)

    def create_target_user(self, username):
        return self.User.objects.create_user(
            username=username,
            email=f"{username}@example.com",
            password="TestPassword@2026",
        )

    def test_owner_can_appoint_administrator_through_api(self):
        from django.urls import reverse

        target = self.create_target_user("api_appointed_admin")

        response = self.client.post(
            reverse("administrator_list_create"),
            {
                "user_id": target.pk,
                "role": self.AdministratorProfile.Role.CAREER_ADMIN,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(
            response.data["administrator"]["role"],
            self.AdministratorProfile.Role.CAREER_ADMIN,
        )

    def test_owner_can_change_administrator_role_through_api(self):
        from django.urls import reverse
        from api.administrator_services import appoint_administrator

        target = self.create_target_user("api_role_admin")
        appoint_administrator(
            actor=self.owner,
            user=target,
            role=self.AdministratorProfile.Role.CAREER_ADMIN,
        )

        response = self.client.post(
            reverse("administrator_role_change", args=[target.pk]),
            {"role": self.AdministratorProfile.Role.SUPPORT_ADMIN},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data["administrator"]["role"],
            self.AdministratorProfile.Role.SUPPORT_ADMIN,
        )

    def test_owner_can_deactivate_and_reactivate_through_api(self):
        from django.urls import reverse
        from api.administrator_services import appoint_administrator

        target = self.create_target_user("api_reactivate_admin")
        appoint_administrator(
            actor=self.owner,
            user=target,
            role=self.AdministratorProfile.Role.SUPPORT_ADMIN,
        )

        deactivate_response = self.client.post(
            reverse("administrator_deactivate", args=[target.pk]),
            {},
            format="json",
        )
        self.assertEqual(deactivate_response.status_code, 200)

        reactivate_response = self.client.post(
            reverse("administrator_reactivate", args=[target.pk]),
            {},
            format="json",
        )
        self.assertEqual(reactivate_response.status_code, 200)
        self.assertTrue(
            self.AdministratorProfile.objects.get(user=target).is_active
        )

    def test_ownership_transfer_rejects_wrong_password(self):
        from django.urls import reverse
        from api.administrator_services import appoint_administrator
        from api.models import SystemAdministration

        target = self.create_target_user("api_wrong_password_owner")
        appoint_administrator(
            actor=self.owner,
            user=target,
            role=self.AdministratorProfile.Role.CAREER_ADMIN,
        )

        response = self.client.post(
            reverse("system_ownership_transfer"),
            {
                "new_owner_id": target.pk,
                "confirmation": "TRANSFER OWNERSHIP",
                "current_password": "WrongPassword",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            SystemAdministration.objects.get(key="primary").owner_id,
            self.owner.pk,
        )

    def test_ownership_transfer_rejects_wrong_confirmation(self):
        from django.urls import reverse
        from api.administrator_services import appoint_administrator
        from api.models import SystemAdministration

        target = self.create_target_user("api_wrong_confirmation_owner")
        appoint_administrator(
            actor=self.owner,
            user=target,
            role=self.AdministratorProfile.Role.CAREER_ADMIN,
        )

        response = self.client.post(
            reverse("system_ownership_transfer"),
            {
                "new_owner_id": target.pk,
                "confirmation": "YES",
                "current_password": "TestPassword@2026",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            SystemAdministration.objects.get(key="primary").owner_id,
            self.owner.pk,
        )

    def test_owner_can_transfer_ownership_through_api(self):
        from django.urls import reverse
        from api.administrator_services import appoint_administrator
        from api.models import SystemAdministration

        target = self.create_target_user("api_new_system_owner")
        appoint_administrator(
            actor=self.owner,
            user=target,
            role=self.AdministratorProfile.Role.CAREER_ADMIN,
        )

        response = self.client.post(
            reverse("system_ownership_transfer"),
            {
                "new_owner_id": target.pk,
                "confirmation": "TRANSFER OWNERSHIP",
                "current_password": "TestPassword@2026",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            SystemAdministration.objects.get(key="primary").owner_id,
            target.pk,
        )
from django.test import TestCase


class AdministratorRoleBoundaryTests(TestCase):
    def test_auditor_cannot_gain_career_access_from_direct_or_extra_group_grants(self):
        from django.contrib.auth import get_user_model
        from django.contrib.auth.models import Group, Permission
        from types import SimpleNamespace
        from api.models import AdministratorProfile
        from api.permissions import CanManageCareers

        User = get_user_model()
        auditor = User.objects.create_user(
            username="role_boundary_auditor",
            password="TestPassword@2026",
        )
        AdministratorProfile.objects.create(
            user=auditor,
            role=AdministratorProfile.Role.AUDITOR,
        )

        permission = Permission.objects.get(
            content_type__app_label="api",
            codename="manage_careers",
        )

        permission_checker = CanManageCareers()
        request = SimpleNamespace(user=auditor)

        auditor.user_permissions.add(permission)
        self.assertFalse(permission_checker.has_permission(request, None))

        auditor.user_permissions.remove(permission)

        unrelated_group = Group.objects.create(name="Unrelated Extra Group")
        unrelated_group.permissions.add(permission)
        auditor.groups.add(unrelated_group)

        self.assertFalse(permission_checker.has_permission(request, None))
