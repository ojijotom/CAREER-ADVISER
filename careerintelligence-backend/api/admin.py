from django.contrib import admin

from .models import (
    UserProfile,
    UniversityProfile,
    StudentProfile,
    EmployerProfile,
    Skill,
    StudentSkill,
    Career,
    CareerSkillRequirement,
    Vacancy,
    VacancySkill,
    JobApplication,
    StudentDocument,
    IntelligenceAnalysis,
)


@admin.register(UniversityProfile)
class UniversityProfileAdmin(admin.ModelAdmin):
    list_display = (
        "institution_name",
        "institution_type",
        "location",
        "is_verified",
        "created_at",
    )
    list_filter = ("is_verified", "institution_type")
    search_fields = ("institution_name", "institution_type", "location")
    list_editable = ("is_verified",)
    readonly_fields = ("created_at", "updated_at")
    ordering = ("institution_name",)


admin.site.register([
    UserProfile,
    StudentProfile,
    EmployerProfile,
    Skill,
    StudentSkill,
    Career,
    CareerSkillRequirement,
    Vacancy,
    VacancySkill,
    JobApplication,
    StudentDocument,
    IntelligenceAnalysis,
])
