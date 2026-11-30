from intelligence_engine.skill_extraction import extract_skills, discover_skills
from intelligence_engine.document_extraction import extract_document
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.db.models import Avg, Count, Q
from django.db import transaction
from django.utils import timezone
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode

from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from rest_framework_simplejwt.tokens import RefreshToken

from .auth_serializers import RegisterSerializer
from .models import (
    StudentProfile,
    UniversityProfile,
    EmployerProfile,
    Skill,
    StudentSkill,
    SkillDiscovery,
    SkillDiscoveryOccurrence,
    StudentDocument,
    JobApplication,
    Notification,
    Vacancy,
    Career,
    IntelligenceAnalysis,
)
from .serializers import (
    StudentProfileSerializer,
    EmployerProfileSerializer,
    SkillSerializer,
    StudentSkillSerializer,
    VacancySerializer,
    CareerSerializer,
    StudentApplicationSerializer,
    EmployerApplicationSerializer,
    NotificationSerializer,
)
from .permissions import IsStudentRecordOwner, IsStudent, IsEmployer, IsSkillCatalogueReviewer, IsUniversity
import os
import uuid
import zipfile

from pathlib import Path

from django.conf import settings
from django.core.files.storage import FileSystemStorage
from django.http import FileResponse
from django.utils.text import get_valid_filename

from rest_framework.parsers import MultiPartParser, FormParser

from .models import StudentDocument
from .serializers import StudentDocumentSerializer

def api_status(request):
    """Public backend health-check endpoint."""
    return JsonResponse({
        "project": "Career Intelligence",
        "message": "Backend is running successfully",
        "status": "success",
    })


class RegisterView(APIView):
    """Register a student, employer or university account."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = serializer.save()

        profile = user.career_profile

        response_data = {
            "message": (
                "University registration submitted. Your account is pending administrator verification."
                if profile.role == "university"
                else "Account created successfully."
            ),
            "pending_verification": profile.role == "university",
            "user": {
                "id": user.id,
                "username": user.username,
                "email": user.email,
                "first_name": user.first_name,
                "last_name": user.last_name,
                "role": profile.role,
                "phone_number": profile.phone_number,
            },
        }

        if profile.role != "university":
            refresh = RefreshToken.for_user(user)
            response_data["tokens"] = {
                "refresh": str(refresh),
                "access": str(refresh.access_token),
            }

        return Response(
            response_data,
            status=status.HTTP_201_CREATED,
        )


class CurrentUserView(APIView):
    """Return details for the currently authenticated user."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        profile = getattr(user, "career_profile", None)

        return Response({
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "role": profile.role if profile else None,
            "phone_number": profile.phone_number if profile else None,
        })


class PasswordResetRequestView(APIView):
    """Send a secure password-reset link without revealing account existence."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        email = request.data.get("email", "").strip()

        if email:
            User = get_user_model()
            users = User.objects.filter(
                email__iexact=email,
                is_active=True,
            )

            for user in users:
                uid = urlsafe_base64_encode(force_bytes(user.pk))
                token = default_token_generator.make_token(user)

                frontend_url = getattr(
                    settings,
                    "FRONTEND_URL",
                    "http://localhost:5173",
                ).rstrip("/")

                reset_url = (
                    f"{frontend_url}/reset-password/{uid}/{token}"
                )

                try:
                    send_mail(
                        subject="Reset your Career Intelligence password",
                        message=(
                            f"Hello {user.first_name or user.username},\n\n"
                            "We received a request to reset your password.\n\n"
                            f"Use this link to choose a new password:\n{reset_url}\n\n"
                            "If you did not request this, you can ignore "
                            "this email."
                        ),
                        from_email=settings.DEFAULT_FROM_EMAIL,
                        recipient_list=[user.email],
                        fail_silently=False,
                    )
                except Exception:
                    import logging
                    logging.getLogger(__name__).exception(
                        "Password-reset email could not be sent."
                    )

        return Response({
            "message": (
                "If an account exists for that email, password reset "
                "instructions have been sent."
            )
        })


class PasswordResetConfirmView(APIView):
    """Validate a reset token and set a new account password."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        uid = request.data.get("uid", "")
        token = request.data.get("token", "")
        new_password = request.data.get("new_password", "")
        confirm_password = request.data.get("confirm_password", "")

        if not all([uid, token, new_password, confirm_password]):
            return Response(
                {"message": "All fields are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if new_password != confirm_password:
            return Response(
                {"message": "The passwords do not match."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user_id = force_str(urlsafe_base64_decode(uid))
            User = get_user_model()
            user = User.objects.get(pk=user_id, is_active=True)
        except (ValueError, TypeError, OverflowError, User.DoesNotExist):
            return Response(
                {"message": "The reset link is invalid or has expired."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not default_token_generator.check_token(user, token):
            return Response(
                {"message": "The reset link is invalid or has expired."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            validate_password(new_password, user=user)
        except Exception as error:
            from django.core.exceptions import ValidationError

            if isinstance(error, ValidationError):
                return Response(
                    {"message": list(error.messages)},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            raise

        user.set_password(new_password)
        user.save(update_fields=["password"])

        return Response({
            "message": "Your password has been reset successfully."
        })

class StudentProfileView(APIView):
    """Retrieve and update the authenticated student's own profile."""

    permission_classes = [IsStudentRecordOwner]

    def get_object(self):
        student = get_object_or_404(
            StudentProfile.objects.select_related(
                "user_profile",
                "university",
            ),
            user_profile__user=self.request.user,
        )

        self.check_object_permissions(self.request, student)
        return student

    def get(self, request):
        student = self.get_object()
        serializer = StudentProfileSerializer(student)
        return Response(serializer.data)

    def patch(self, request):
        student = self.get_object()

        serializer = StudentProfileSerializer(
            student,
            data=request.data,
            partial=True,
        )

        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response({
            "message": "Student profile updated successfully.",
            "profile": serializer.data,
        })


class SkillCatalogueView(APIView):
    """Return the shared catalogue of active skills."""

    permission_classes = [AllowAny]

    def get(self, request):
        skills = Skill.objects.filter(
            is_active=True
        ).order_by("name")

        serializer = SkillSerializer(skills, many=True)
        return Response(serializer.data)


class StudentSkillsView(APIView):
    """List and add skills belonging to the authenticated student."""

    permission_classes = [IsStudentRecordOwner]

    def get_student(self):
        return get_object_or_404(
            StudentProfile,
            user_profile__user=self.request.user,
        )

    def get(self, request):
        student = self.get_student()

        skills = StudentSkill.objects.filter(
            student=student
        ).select_related("skill").order_by("skill__name")

        serializer = StudentSkillSerializer(skills, many=True)
        return Response(serializer.data)

    def post(self, request):
        student = self.get_student()

        serializer = StudentSkillSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        skill = serializer.validated_data["skill"]

        if StudentSkill.objects.filter(
            student=student,
            skill=skill,
        ).exists():
            return Response(
                {"skill": ["You have already added this skill."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        student_skill = serializer.save(student=student)

        return Response(
            {
                "message": "Skill added successfully.",
                "skill": StudentSkillSerializer(student_skill).data,
            },
            status=status.HTTP_201_CREATED,
        )


class StudentSkillDetailView(APIView):
    """Update or delete one skill belonging to the authenticated student."""

    permission_classes = [IsStudentRecordOwner]

    def get_object(self, pk):
        student_skill = get_object_or_404(
            StudentSkill.objects.select_related("student", "skill"),
            pk=pk,
            student__user_profile__user=self.request.user,
        )

        self.check_object_permissions(self.request, student_skill)
        return student_skill

    def patch(self, request, pk):
        student_skill = self.get_object(pk)

        serializer = StudentSkillSerializer(
            student_skill,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)

        new_skill = serializer.validated_data.get(
            "skill",
            student_skill.skill,
        )

        duplicate_exists = StudentSkill.objects.filter(
            student=student_skill.student,
            skill=new_skill,
        ).exclude(pk=student_skill.pk).exists()

        if duplicate_exists:
            return Response(
                {"skill": ["You have already added this skill."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer.save()

        return Response({
            "message": "Skill updated successfully.",
            "skill": serializer.data,
        })

    def delete(self, request, pk):
        student_skill = self.get_object(pk)
        student_skill.delete()

        return Response(status=status.HTTP_204_NO_CONTENT)

# ============================================================
# 7. STUDENT DOCUMENT MANAGEMENT
# ============================================================

MAX_DOCUMENT_SIZE = 5 * 1024 * 1024

ALLOWED_DOCUMENT_TYPES = {
    "application/pdf": {
        "extension": ".pdf",
        "signature": b"%PDF-",
    },
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
        "extension": ".docx",
        "signature": None,
    },
}


def validate_student_document(uploaded_file):
    """Validate document size, extension and actual file structure."""

    if uploaded_file.size > MAX_DOCUMENT_SIZE:
        raise ValueError("The maximum document size is 5 MB.")

    if uploaded_file.size == 0:
        raise ValueError("The uploaded document is empty.")

    original_name = Path(uploaded_file.name).name
    extension = Path(original_name).suffix.lower()

    if extension not in (".pdf", ".docx"):
        raise ValueError("Only PDF and DOCX documents are allowed.")

    uploaded_file.seek(0)
    file_start = uploaded_file.read(8)
    uploaded_file.seek(0)

    if extension == ".pdf":
        if not file_start.startswith(b"%PDF-"):
            raise ValueError("The uploaded file is not a valid PDF.")

    elif extension == ".docx":
        if not zipfile.is_zipfile(uploaded_file):
            raise ValueError("The uploaded DOCX file is invalid.")

        uploaded_file.seek(0)

        try:
            with zipfile.ZipFile(uploaded_file) as archive:
                names = set(archive.namelist())

                required_files = {
                    "[Content_Types].xml",
                    "word/document.xml",
                }

                if not required_files.issubset(names):
                    raise ValueError("The uploaded DOCX structure is invalid.")

        except zipfile.BadZipFile:
            raise ValueError("The uploaded DOCX file is invalid.")

    uploaded_file.seek(0)

    return extension


class StudentDocumentsView(APIView):
    """List and upload documents belonging to the authenticated student."""

    permission_classes = [IsStudentRecordOwner]
    parser_classes = [MultiPartParser, FormParser]

    def get_student(self):
        return get_object_or_404(
            StudentProfile,
            user_profile__user=self.request.user,
        )

    def get(self, request):
        student = self.get_student()

        documents = StudentDocument.objects.filter(
            student=student
        ).order_by("-uploaded_at")

        serializer = StudentDocumentSerializer(
            documents,
            many=True,
        )

        return Response(serializer.data)

    def post(self, request):
        student = self.get_student()

        uploaded_file = request.FILES.get("file")
        document_type = request.data.get("document_type")

        if uploaded_file is None:
            return Response(
                {"file": ["Please select a document to upload."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        allowed_types = [
            choice[0]
            for choice in StudentDocument.DocumentType.choices
        ]

        if document_type not in allowed_types:
            return Response(
                {"document_type": ["Select a valid document type."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            extension = validate_student_document(uploaded_file)
        except ValueError as error:
            return Response(
                {"file": [str(error)]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        original_filename = get_valid_filename(
            Path(uploaded_file.name).name
        )[:255]

        storage_directory = Path("student_documents") / str(student.pk)

        storage = FileSystemStorage(
            location=settings.MEDIA_ROOT,
            base_url=None,
        )

        storage_key = (
            storage_directory / f"{uuid.uuid4().hex}{extension}"
        ).as_posix()

        saved_name = None

        try:
            saved_name = storage.save(storage_key, uploaded_file)

            document = StudentDocument.objects.create(
                student=student,
                document_type=document_type,
                original_filename=original_filename,
                storage_key=saved_name,
                mime_type=(
                    "application/pdf"
                    if extension == ".pdf"
                    else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                ),
                size_bytes=uploaded_file.size,
            )

       
        except Exception:
            if saved_name and storage.exists(saved_name):
                storage.delete(saved_name)

            raise

       
       
        # Extract readable text from the saved document.
        document.extraction_status = (
            StudentDocument.ExtractionStatus.PROCESSING
        )
        document.save(update_fields=["extraction_status"])

        try:
            extraction = extract_document(
                storage.path(saved_name)
            )

            document.extracted_data = {
                "text": extraction["text"],
                "pages": extraction.get("page_count", 0),
                "characters": extraction.get("character_count", 0),
                "metadata": extraction.get("metadata", {}),
                "truncated": extraction.get("truncated", False),
                "is_empty": extraction.get("is_empty", False),
                "requires_ocr": extraction.get("requires_ocr", False),
                "format": extraction.get("format", ""),
                "error": None,
            }

            document.extraction_status = (
                StudentDocument.ExtractionStatus.COMPLETED
            )

            # Automatically detect skills from CVs and transcripts.
            detected_skill_data = []

            if document.document_type in ["cv", "transcript"]:
                try:
                    detected_skills = extract_skills(
                        extraction.get("text", ""),
                        Skill.objects.filter(is_active=True),
                    )

                    if document.document_type == "cv":
                        skill_source = (
                            StudentSkill.Source.CV_EXTRACTED
                        )
                    else:
                        skill_source = (
                            StudentSkill.Source.TRANSCRIPT_EXTRACTED
                        )

                    for item in detected_skills:
                        skill = item["skill"]

                        StudentSkill.objects.get_or_create(
                            student=student,
                            skill=skill,
                            defaults={
                                "level": None,
                                "verified": False,
                                "source": skill_source,
                                "evidence_description": item["evidence"],
                            },
                        )

                        detected_skill_data.append({
                            "name": skill.name,
                            "matched_alias": item["matched_alias"],
                            "evidence": item["evidence"],
                        })

                    # Discover additional skills without publishing them.
                    discovered_skill_data = []
                    active_catalogue = Skill.objects.filter(is_active=True)

                    discovered_skills = discover_skills(
                        extraction.get("text", ""),
                        active_catalogue,
                    )

                    for item in discovered_skills:
                        discovery, created = SkillDiscovery.objects.get_or_create(
                            normalized_name=item["normalized_name"],
                            defaults={
                                "name": item["name"],
                                "suggested_category": item["category"],
                                "aliases": list(dict.fromkeys(
                                    item["aliases"] + [item["matched_alias"]]
                                )),
                                "review_status": SkillDiscovery.ReviewStatus.PENDING,
                            },
                        )

                        # Record this document only once for each discovery.
                        SkillDiscoveryOccurrence.objects.get_or_create(
                            discovery=discovery,
                            document=document,
                        )

                        discovered_skill_data.append({
                            "name": discovery.name,
                            "category": discovery.suggested_category,
                            "review_status": discovery.review_status,
                        })

                    document.extracted_data["discovered_skills"] = (
                        discovered_skill_data
                    )
                    document.extracted_data["detected_skills"] = (
                        detected_skill_data
                    )

                except Exception as skill_error:
                    document.extracted_data["skill_extraction_error"] = (
                        str(skill_error)
                    )

        except Exception as error:
            document.extracted_data = {
                "text": "",
                "pages": 0,
                "characters": 0,
                "metadata": {},
                "truncated": False,
                "is_empty": True,
                "requires_ocr": False,
                "error": str(error),
            }

            document.extraction_status = (
                StudentDocument.ExtractionStatus.FAILED
            )

        # Extracted information must always await student review.
        document.review_status = (
            StudentDocument.ReviewStatus.PENDING
        )

        document.save(
            update_fields=[
                "extracted_data",
                "extraction_status",
                "review_status",
            ]
        )

        serializer = StudentDocumentSerializer(document)


        return Response(
            {
                "message": "Document uploaded successfully.",
                "document": serializer.data,
            },
            status=status.HTTP_201_CREATED,
        )



class StudentDocumentDetailView(APIView):
    """Download or delete a document owned by the authenticated student."""

    permission_classes = [IsStudentRecordOwner]

    def get_object(self, pk):
        document = get_object_or_404(
            StudentDocument.objects.select_related("student"),
            pk=pk,
            student__user_profile__user=self.request.user,
        )

        self.check_object_permissions(self.request, document)

        return document

    def get(self, request, pk):
        document = self.get_object(pk)

        storage = FileSystemStorage(
            location=settings.MEDIA_ROOT,
            base_url=None,
        )

        if not storage.exists(document.storage_key):
            return Response(
                {"error": "The requested document file is missing."},
                status=status.HTTP_404_NOT_FOUND,
            )

        file_handle = storage.open(document.storage_key, "rb")

        response = FileResponse(
            file_handle,
            as_attachment=True,
            filename=document.original_filename,
            content_type="application/octet-stream",
        )

        response["X-Content-Type-Options"] = "nosniff"
        response["Cache-Control"] = "private, no-store"

        return response

    def delete(self, request, pk):
        document = self.get_object(pk)

        storage = FileSystemStorage(
            location=settings.MEDIA_ROOT,
            base_url=None,
        )

        storage.delete(document.storage_key)
        document.delete()

        return Response(status=status.HTTP_204_NO_CONTENT)

class PublicCareersView(APIView):
    """Return active careers for public browsing."""

    permission_classes = [AllowAny]

    def get(self, request):
        careers = Career.objects.filter(
            is_active=True
        ).prefetch_related(
            "skill_requirements__skill"
        ).order_by("title")

        serializer = CareerSerializer(careers, many=True)
        return Response(serializer.data)


class PublicUniversitiesView(APIView):
    """Return verified universities for student registration."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        universities = UniversityProfile.objects.filter(
            is_verified=True
        ).order_by("institution_name").values(
            "id",
            "institution_name",
            "institution_type",
            "location",
        )

        return Response(list(universities))

class StudentVacanciesView(APIView):
    """Return currently available vacancies for public browsing."""

    permission_classes = [AllowAny]

    def get(self, request):
        vacancies = Vacancy.objects.filter(
            status=Vacancy.Status.ACTIVE
        ).filter(
            Q(closing_date__isnull=True)
            | Q(closing_date__gte=timezone.localdate())
        ).select_related(
            "employer"
        ).prefetch_related(
            "skill_requirements__skill"
        ).order_by("-created_at")

        serializer = VacancySerializer(
            vacancies,
            many=True,
        )

        return Response(serializer.data)
    
class StudentDashboardView(APIView):
    """Return real dashboard information for the authenticated student."""

    permission_classes = [IsStudent]

    def get(self, request):
        student = get_object_or_404(
            StudentProfile.objects.select_related(
                "user_profile__user",
                "university",
            ),
            user_profile__user=request.user,
        )

        user = student.user_profile.user

        # Student's actual skills
        skills = StudentSkill.objects.filter(
            student=student
        ).select_related("skill").order_by("skill__name")

        assessed_skills = skills.exclude(level__isnull=True)
        average_level = assessed_skills.aggregate(
            average=Avg("level")
        )["average"]

        # Student's actual documents
        documents = StudentDocument.objects.filter(student=student)

        # Student's actual job applications
        applications = JobApplication.objects.filter(
            student=student
        ).select_related(
            "vacancy",
            "vacancy__employer",
        ).order_by("-applied_at")

        # Currently available vacancies
        active_vacancies = Vacancy.objects.filter(
            status=Vacancy.Status.ACTIVE
        ).filter(
            Q(closing_date__isnull=True)
            | Q(closing_date__gte=timezone.localdate())
        ).select_related(
            "employer"
        ).order_by("-created_at")

        # Previously saved intelligence analyses
        analyses = IntelligenceAnalysis.objects.filter(
            student=student,
            status=IntelligenceAnalysis.Status.COMPLETED,
        ).select_related(
            "career",
            "vacancy",
        ).order_by("-created_at")

        return Response({
            "student": {
                "id": student.id,
                "first_name": user.first_name,
                "last_name": user.last_name,
                "username": user.username,
                "email": user.email,
                "programme": student.programme,
                "education_level": student.education_level,
                "graduation_year": student.graduation_year,
                "university": (
                    student.university.institution_name
                    if student.university else None
                ),
            },

            "statistics": {
                "skills_count": skills.count(),
                "assessed_skills_count": assessed_skills.count(),
                "average_skill_level": (
                    round(float(average_level), 1)
                    if average_level is not None else None
                ),
                "documents_count": documents.count(),
                "verified_documents_count": documents.filter(
                    review_status=StudentDocument.ReviewStatus.VERIFIED
                ).count(),
                "applications_count": applications.count(),
                "active_vacancies_count": active_vacancies.count(),
            },

            "skills": [
                {
                    "id": item.id,
                    "name": item.skill.name,
                    "category": item.skill.category,
                    "level": item.level,
                    "verified": item.verified,
                    "source": item.source,
                    "evidence_description": item.evidence_description,
                }
                for item in skills
            ],

            "applications": [
                {
                    "id": item.id,
                    "job_title": item.vacancy.title,
                    "company": item.vacancy.employer.company_name,
                    "status": item.status,
                    "applied_at": item.applied_at.isoformat(),
                }
                for item in applications[:5]
            ],

            "vacancies": [
                {
                    "id": item.id,
                    "title": item.title,
                    "company": item.employer.company_name,
                    "location": item.location,
                    "employment_type": item.employment_type,
                    "work_mode": item.work_mode,
                    "closing_date": (
                        item.closing_date.isoformat()
                        if item.closing_date else None
                    ),
                }
                for item in active_vacancies[:5]
            ],

            "career_analyses": [
                {
                    "id": item.id,
                    "analysis_type": item.analysis_type,
                    "career": (
                        item.career.title if item.career else None
                    ),
                    "result": item.result,
                    "created_at": item.created_at.isoformat(),
                }
                for item in analyses[:5]
            ],
        })



from rest_framework.generics import ListCreateAPIView
from .permissions import IsEmployer
from .serializers import EmployerVacancySerializer


class EmployerVacanciesView(ListCreateAPIView):
    """Let employers create vacancies and view only their own."""

    serializer_class = EmployerVacancySerializer
    permission_classes = [IsEmployer]

    def get_queryset(self):
        employer = self.request.user.career_profile.employer_profile
        return Vacancy.objects.filter(employer=employer).order_by("-created_at")

    def perform_create(self, serializer):
        employer = self.request.user.career_profile.employer_profile
        serializer.save(employer=employer)



class EmployerVacancyDetailView(APIView):
    """Allow employers to manage only their own vacancies."""

    permission_classes = [IsEmployer]

    def get_vacancy(self, request, pk):
        employer = request.user.career_profile.employer_profile
        return get_object_or_404(
            Vacancy,
            pk=pk,
            employer=employer,
        )

    def patch(self, request, pk):
        vacancy = self.get_vacancy(request, pk)
        new_status = request.data.get("status")

        allowed_statuses = [
            Vacancy.Status.DRAFT,
            Vacancy.Status.ACTIVE,
            Vacancy.Status.PAUSED,
            Vacancy.Status.CLOSED,
        ]

        if new_status not in allowed_statuses:
            return Response(
                {"status": ["Choose draft, active, paused, or closed."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        vacancy.status = new_status
        vacancy.save(update_fields=["status", "updated_at"])

        serializer = VacancySerializer(vacancy)
        return Response(serializer.data)

    def delete(self, request, pk):
        vacancy = self.get_vacancy(request, pk)

        if vacancy.applications.exists():
            return Response(
                {
                    "detail": (
                        "This vacancy has applications and cannot be "
                        "permanently deleted. Close it instead."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        vacancy.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

class StudentNotificationsView(APIView):
    """List notifications belonging to the authenticated student."""

    permission_classes = [IsStudent]

    def get(self, request):
        student = request.user.career_profile.student_profile
        notifications = Notification.objects.filter(student=student)
        serializer = NotificationSerializer(notifications, many=True)
        return Response(serializer.data)


class StudentNotificationDetailView(APIView):
    """Mark one of the authenticated student's notifications as read."""

    permission_classes = [IsStudent]

    def patch(self, request, pk):
        student = request.user.career_profile.student_profile

        notification = get_object_or_404(
            Notification,
            pk=pk,
            student=student,
        )

        notification.is_read = True
        notification.save(update_fields=["is_read"])

        serializer = NotificationSerializer(notification)
        return Response(serializer.data)


class StudentApplicationsView(APIView):
    """Allow students to submit and view their own applications."""

    permission_classes = [IsStudent]

    def get(self, request):
        student = request.user.career_profile.student_profile

        applications = JobApplication.objects.filter(
            student=student
        ).select_related(
            "vacancy",
            "vacancy__employer",
        ).order_by("-applied_at")

        serializer = StudentApplicationSerializer(applications, many=True)
        return Response(serializer.data)

    def post(self, request):
        student = request.user.career_profile.student_profile
        vacancy_id = request.data.get("vacancy")

        if not vacancy_id:
            return Response(
                {"vacancy": ["This field is required."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        vacancy = get_object_or_404(
            Vacancy,
            pk=vacancy_id,
            status=Vacancy.Status.ACTIVE,
        )

        if vacancy.closing_date and vacancy.closing_date < timezone.localdate():
            return Response(
                {"detail": "This vacancy is closed for applications."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if JobApplication.objects.filter(
            student=student,
            vacancy=vacancy,
        ).exists():
            return Response(
                {"detail": "You have already applied for this vacancy."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        application = JobApplication.objects.create(
            student=student,
            vacancy=vacancy,
            cover_letter=request.data.get("cover_letter", ""),
        )

        serializer = StudentApplicationSerializer(application)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class EmployerApplicationsView(APIView):
    """List applications received by the authenticated employer."""

    permission_classes = [IsEmployer]

    def get(self, request):
        employer = request.user.career_profile.employer_profile

        applications = JobApplication.objects.filter(
            vacancy__employer=employer,
        ).select_related(
            "student__user_profile__user",
            "vacancy",
        ).order_by("-applied_at")

        serializer = EmployerApplicationSerializer(
            applications,
            many=True,
        )
        return Response(serializer.data)


class EmployerApplicationDetailView(APIView):
    """Allow employers to update application statuses for their vacancies."""

    permission_classes = [IsEmployer]

    def patch(self, request, pk):
        employer = request.user.career_profile.employer_profile

        application = get_object_or_404(
            JobApplication,
            pk=pk,
            vacancy__employer=employer,
        )

        new_status = request.data.get("status")

        allowed_statuses = dict(JobApplication.Status.choices)

        if new_status not in allowed_statuses:
            return Response(
                {
                    "status": [
                        "A valid application status is required."
                    ]
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        previous_status = application.status

        if new_status != previous_status:
            application.status = new_status
            application.save(update_fields=["status", "updated_at"])

            Notification.objects.create(
                student=application.student,
                application=application,
                title="Application status updated",
                message=(
                    f"Your application for {application.vacancy.title} "
                    f"has been updated to: {allowed_statuses[new_status]}."
                ),
            )
            student_email = application.student.user_profile.user.email

            if student_email:
                try:
                    send_mail(
                        subject="Your Career Intelligence application status has changed",
                        message=(
                            f"Hello {application.student.user_profile.user.first_name or application.student.user_profile.user.username},\n\n"
                            f"Your application for {application.vacancy.title} "
                            f"has been updated.\n\n"
                            f"New status: {allowed_statuses[new_status]}\n\n"
                            "Log in to your Career Intelligence account "
                            "to view your application details."
                        ),
                        from_email=settings.DEFAULT_FROM_EMAIL,
                        recipient_list=[student_email],
                        fail_silently=False,
                    )
                except Exception:
                    import logging
                    logging.getLogger(__name__).exception(
                        "Application status email could not be sent."
                    )

        serializer = EmployerApplicationSerializer(application)
        return Response(serializer.data)


class EmployerProfileView(APIView):
    """Retrieve and update the authenticated employer's company profile."""

    permission_classes = [IsEmployer]

    def get(self, request):
        profile = request.user.career_profile.employer_profile
        serializer = EmployerProfileSerializer(profile)
        return Response(serializer.data)

    def patch(self, request):
        profile = request.user.career_profile.employer_profile
        serializer = EmployerProfileSerializer(
            profile,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)







class SkillDiscoveryReviewView(APIView):
    permission_classes = [IsSkillCatalogueReviewer, IsUniversity]

    def get(self, request):
        review_status = request.query_params.get("status", "pending")

        allowed_statuses = [
            choice[0] for choice in SkillDiscovery.ReviewStatus.choices
        ]

        discoveries = SkillDiscovery.objects.annotate(
            occurrence_count=Count("occurrences")
        ).order_by("-created_at")

        if review_status != "all":
            if review_status not in allowed_statuses:
                return Response(
                    {"error": "Invalid review status."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            discoveries = discoveries.filter(review_status=review_status)

        results = [
            {
                "id": item.id,
                "name": item.name,
                "category": item.suggested_category,
                "aliases": item.aliases,
                "review_status": item.review_status,
                "occurrence_count": item.occurrence_count,
                "created_at": item.created_at,
                "approved_skill_id": item.approved_skill_id,
            }
            for item in discoveries
        ]

        return Response(results)


class SkillDiscoveryReviewDetailView(APIView):
    permission_classes = [IsSkillCatalogueReviewer, IsUniversity]

    def post(self, request, pk):
        action = request.data.get("action")

        if action not in ["approve", "reject", "merge"]:
            return Response(
                {"error": "Action must be approve, reject or merge."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            discovery = get_object_or_404(
                SkillDiscovery.objects.select_for_update(),
                pk=pk,
            )

            if discovery.review_status != SkillDiscovery.ReviewStatus.PENDING:
                return Response(
                    {"error": "This discovery has already been reviewed."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            approved_skill = None

            if action == "reject":
                discovery.review_status = SkillDiscovery.ReviewStatus.REJECTED

            elif action == "approve":
                existing_skill = Skill.objects.filter(
                    name__iexact=discovery.name
                ).first()

                if existing_skill:
                    approved_skill = existing_skill
                    discovery.review_status = SkillDiscovery.ReviewStatus.MERGED
                else:
                    approved_skill = Skill.objects.create(
                        name=discovery.name,
                        category=discovery.suggested_category,
                        description=discovery.description,
                        aliases=discovery.aliases or [],
                        is_active=True,
                    )
                    discovery.review_status = SkillDiscovery.ReviewStatus.APPROVED

            elif action == "merge":
                target_skill_id = request.data.get("target_skill_id")

                if not target_skill_id:
                    return Response(
                        {"error": "target_skill_id is required for merging."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                approved_skill = get_object_or_404(
                    Skill.objects.select_for_update(),
                    pk=target_skill_id,
                )

                discovery.review_status = SkillDiscovery.ReviewStatus.MERGED

            if approved_skill:
                existing_aliases = approved_skill.aliases or []
                new_aliases = discovery.aliases or []

                if approved_skill.name.strip().lower() != discovery.name.strip().lower():
                    new_aliases.append(discovery.name)

                approved_skill.aliases = list(dict.fromkeys(
                    alias.strip()
                    for alias in existing_aliases + new_aliases
                    if isinstance(alias, str) and alias.strip()
                ))
                approved_skill.save(update_fields=["aliases"])

                discovery.approved_skill = approved_skill

            discovery.reviewed_by = request.user
            discovery.reviewed_at = timezone.now()
            discovery.save()

        return Response({
            "message": "Skill discovery reviewed successfully.",
            "id": discovery.id,
            "name": discovery.name,
            "review_status": discovery.review_status,
            "approved_skill_id": discovery.approved_skill_id,
        })


class UniversityAnalyticsView(APIView):
    """Return institution-scoped analytics for the authenticated university."""

    permission_classes = [IsUniversity]

    @staticmethod
    def group_counts(queryset, field, choices=None, empty_label="Not specified"):
        rows = queryset.values(field).annotate(count=Count("pk", distinct=True))
        counts = {row[field]: row["count"] for row in rows}

        if choices is not None:
            results = [
                {"label": label, "count": counts.pop(value, 0)}
                for value, label in choices
            ]

            # Preserve unexpected database values rather than silently dropping them.
            results.extend(
                {"label": str(value or empty_label), "count": count}
                for value, count in sorted(
                    counts.items(),
                    key=lambda item: str(item[0] or ""),
                )
            )
            return results

        return [
            {"label": str(value or empty_label), "count": count}
            for value, count in sorted(
                counts.items(),
                key=lambda item: str(item[0] or ""),
            )
        ]

    def get(self, request):
        university = request.user.career_profile.university_profile

        # Every dataset is independently scoped to this university.
        students = StudentProfile.objects.filter(university=university)
        skills = StudentSkill.objects.filter(student__university=university)
        documents = StudentDocument.objects.filter(
            student__university=university
        )
        applications = JobApplication.objects.filter(
            student__university=university
        )
        analyses = IntelligenceAnalysis.objects.filter(
            student__university=university
        )

        # Discoveries are shared catalogue records. Count only those that
        # have an occurrence in a document belonging to this university.
        discoveries = SkillDiscovery.objects.filter(
            occurrences__document__student__university=university
        ).distinct()

        verified_skills = skills.filter(verified=True).count()
        total_skills = skills.count()

        summary = {
            "total_students": students.count(),
            "total_skill_records": total_skills,
            "verified_skills": verified_skills,
            "unverified_skills": total_skills - verified_skills,
            "total_documents": documents.count(),
            "total_applications": applications.count(),
            "total_analyses": analyses.count(),
            "total_skill_discoveries": discoveries.count(),
        }

        return Response({
            "summary": summary,

            "students_by_programme": self.group_counts(
                students, "programme",
                empty_label="Not specified",
            ),
            "students_by_education_level": self.group_counts(
                students, "education_level",
                empty_label="Not specified",
            ),
            "students_by_graduation_year": self.group_counts(
                students, "graduation_year",
                empty_label="Not specified",
            ),

            "skills_by_category": self.group_counts(
                skills, "skill__category",
                empty_label="Uncategorized",
            ),
            "skills_by_source": self.group_counts(
                skills, "source",
                choices=StudentSkill.Source.choices,
            ),
            "skill_verification": [
                {"label": "Verified", "count": verified_skills},
                {
                    "label": "Not verified",
                    "count": total_skills - verified_skills,
                },
            ],

            "documents_by_extraction_status": self.group_counts(
                documents, "extraction_status",
                choices=StudentDocument.ExtractionStatus.choices,
            ),
            "documents_by_review_status": self.group_counts(
                documents, "review_status",
                choices=StudentDocument.ReviewStatus.choices,
            ),

            "applications_by_status": self.group_counts(
                applications, "status",
                choices=JobApplication.Status.choices,
            ),

            "analyses_by_type": self.group_counts(
                analyses, "analysis_type",
                choices=IntelligenceAnalysis.AnalysisType.choices,
            ),
            "analyses_by_status": self.group_counts(
                analyses, "status",
                choices=IntelligenceAnalysis.Status.choices,
            ),

            "discoveries_by_status": self.group_counts(
                discoveries, "review_status",
                choices=SkillDiscovery.ReviewStatus.choices,
            ),
        })

class UniversityStudentsView(APIView):
    """List students associated with the authenticated university."""

    permission_classes = [IsUniversity]

    def get(self, request):
        university = request.user.career_profile.university_profile

        students = (
            StudentProfile.objects
            .filter(university=university)
            .select_related("user_profile__user")
            .order_by("user_profile__user__last_name", "user_profile__user__first_name")
        )

        results = [
            {
                "id": student.id,
                "first_name": student.user_profile.user.first_name,
                "last_name": student.user_profile.user.last_name,
                "email": student.user_profile.user.email,
                "programme": student.programme,
                "education_level": student.education_level,
                "graduation_year": student.graduation_year,
                "location": student.location,
            }
            for student in students
        ]

        return Response(results)











