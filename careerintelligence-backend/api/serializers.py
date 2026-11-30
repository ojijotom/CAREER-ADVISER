
from rest_framework import serializers

from .models import (
    StudentProfile,
    EmployerProfile,
    StudentSkill,
    Skill,
    Career,
    CareerSkillRequirement,
    UniversityProfile,
    StudentDocument,
    Vacancy,
    VacancySkill,
    JobApplication,
    Notification,
)


class StudentProfileSerializer(serializers.ModelSerializer):
    """Serialize a student's academic and personal profile."""
    university = serializers.PrimaryKeyRelatedField(
        queryset=UniversityProfile.objects.filter(is_verified=True),
        required=False,
        allow_null=True,
    )

    class Meta:
        model = StudentProfile
        fields = [
            "id",
            "university",
            "programme",
            "education_level",
            "graduation_year",
            "experience_years",
            "interests",
            "location",
            "bio",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "created_at",
            "updated_at",
        ]
class SkillSerializer(serializers.ModelSerializer):
    """Expose the shared skills catalogue."""

    class Meta:
        model = Skill
        fields = [
            "id",
            "name",
            "category",
            "description",
        ]
        read_only_fields = fields

class StudentSkillSerializer(serializers.ModelSerializer):
    skill = serializers.PrimaryKeyRelatedField(
        queryset=Skill.objects.filter(is_active=True),
    )
    skill_name = serializers.CharField(
        source="skill.name",
        read_only=True,
    )

    skill_category = serializers.CharField(
        source="skill.category",
        read_only=True,
    )

    class Meta:
        model = StudentSkill
        fields = [
            "id",
            "skill",
            "skill_name",
            "skill_category",
            "level",
            "verified",
            "source",
            "evidence_description",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "skill_name",
            "skill_category",
            "verified",
            "source",
            "created_at",
            "updated_at",
        ]

class CareerSkillRequirementSerializer(serializers.ModelSerializer):
    """Expose the skill requirements associated with a career."""

    skill_name = serializers.CharField(
        source="skill.name",
        read_only=True,
    )

    class Meta:
        model = CareerSkillRequirement
        fields = [
            "id",
            "skill",
            "skill_name",
            "target_level",
            "weight",
        ]
        read_only_fields = fields


class CareerSerializer(serializers.ModelSerializer):
    """Expose career information and required skills."""

    skill_requirements = CareerSkillRequirementSerializer(
        many=True,
        read_only=True,
    )

    class Meta:
        model = Career
        fields = [
            "id",
            "title",
            "industry",
            "description",
            "education_level",
            "skill_requirements",
        ]
        read_only_fields = fields

class VacancySkillSerializer(serializers.ModelSerializer):
    """Expose the skills required by a job vacancy."""

    skill_name = serializers.CharField(
        source="skill.name",
        read_only=True,
    )
    skill_category = serializers.CharField(
        source="skill.category",
        read_only=True,
    )

    class Meta:
        model = VacancySkill
        fields = [
            "id",
            "skill",
            "skill_name",
            "skill_category",
            "requirement_type",
            "target_level",
            "weight",
        ]
        read_only_fields = fields


class VacancySerializer(serializers.ModelSerializer):
    """Expose vacancy information and its skill requirements."""

    company = serializers.CharField(
        source="employer.company_name",
        read_only=True,
    )

    skill_requirements = VacancySkillSerializer(
        many=True,
        read_only=True,
    )

    class Meta:
        model = Vacancy
        fields = [
            "id",
            "title",
            "company",
            "description",
            "industry",
            "location",
            "employment_type",
            "work_mode",
            "status",
            "education_level",
            "minimum_experience_years",
            "posted_at",
            "closing_date",
            "created_at",
            "skill_requirements",
        ]
        read_only_fields = fields
        
class StudentDocumentSerializer(serializers.ModelSerializer):
    """Serialize document metadata without exposing private storage paths."""

    class Meta:
        model = StudentDocument
        fields = [
            "id",
            "document_type",
            "original_filename",
            "mime_type",
            "size_bytes",
            "extraction_status",
            "review_status",
            "uploaded_at",
        ]
        read_only_fields = fields



class EmployerVacancySerializer(serializers.ModelSerializer):
    """Allow employers to create and manage their own vacancies."""

    class Meta:
        model = Vacancy
        fields = [
            "id",
            "title",
            "description",
            "industry",
            "location",
            "employment_type",
            "work_mode",
            "status",
            "education_level",
            "minimum_experience_years",
            "closing_date",
            "posted_at",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "posted_at",
            "created_at",
        ]


class StudentApplicationSerializer(serializers.ModelSerializer):
    """Student application data with safe vacancy details."""

    vacancy_title = serializers.CharField(
        source="vacancy.title",
        read_only=True,
    )
    company_name = serializers.CharField(
        source="vacancy.employer.company_name",
        read_only=True,
    )

    class Meta:
        model = JobApplication
        fields = [
            "id",
            "vacancy",
            "vacancy_title",
            "company_name",
            "status",
            "cover_letter",
            "applied_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "vacancy_title",
            "company_name",
            "status",
            "applied_at",
            "updated_at",
        ]


class EmployerApplicationSerializer(serializers.ModelSerializer):
    """Allow employers to review applications and update their status."""

    vacancy_title = serializers.CharField(
        source="vacancy.title",
        read_only=True,
    )
    student_name = serializers.SerializerMethodField()

    class Meta:
        model = JobApplication
        fields = [
            "id",
            "vacancy",
            "vacancy_title",
            "student",
            "student_name",
            "status",
            "cover_letter",
            "applied_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "vacancy",
            "vacancy_title",
            "student",
            "student_name",
            "cover_letter",
            "applied_at",
            "updated_at",
        ]

    def get_student_name(self, obj):
        user = obj.student.user_profile.user
        full_name = user.get_full_name().strip()
        return full_name or user.username


class EmployerProfileSerializer(serializers.ModelSerializer):
    """Serialize an employer's company profile."""

    class Meta:
        model = EmployerProfile
        fields = [
            "id",
            "company_name",
            "industry",
            "website",
            "description",
            "location",
            "is_verified",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "is_verified",
            "created_at",
            "updated_at",
        ]

class NotificationSerializer(serializers.ModelSerializer):
    """Serialize student application notifications."""

    class Meta:
        model = Notification
        fields = [
            "id",
            "title",
            "message",
            "application",
            "is_read",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "title",
            "message",
            "application",
            "created_at",
        ]
