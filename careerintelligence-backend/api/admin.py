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
    AdministratorProfile,
    SystemAdministration,
    AdministratorAuditLog,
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


@admin.register(AdministratorProfile)
class AdministratorProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "role", "is_active", "appointed_by", "appointed_at")
    list_filter = ("role", "is_active")
    search_fields = ("user__username", "user__email")
    readonly_fields = ("appointed_at", "updated_at")

    def get_form(self, request, obj=None, **kwargs):
        form = super().get_form(request, obj, **kwargs)
        role_field = form.base_fields.get("role")

        if role_field:
            role_field.choices = [
                choice for choice in role_field.choices
                if choice[0] != "owner"
            ]

        return form

    def _allowed(self, request):
        from .permissions import CanManageAdministrators
        return CanManageAdministrators().has_permission(request, None)

    def has_module_permission(self, request):
        return self._allowed(request)

    def has_view_permission(self, request, obj=None):
        return self._allowed(request)

    def has_add_permission(self, request):
        return self._allowed(request)

    def has_change_permission(self, request, obj=None):
        return self._allowed(request)

    def has_delete_permission(self, request, obj=None):
        return self._allowed(request)


@admin.register(SystemAdministration)
class SystemAdministrationAdmin(admin.ModelAdmin):
    list_display = ("key", "owner", "updated_at")
    readonly_fields = ("key", "owner", "updated_at")

    def has_module_permission(self, request):
        from .permissions import is_system_owner
        return is_system_owner(request.user)

    def has_view_permission(self, request, obj=None):
        from .permissions import is_system_owner
        return is_system_owner(request.user)

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(AdministratorAuditLog)
class AdministratorAuditLogAdmin(admin.ModelAdmin):
    list_display = ("action", "actor", "target_type", "target_id", "created_at")
    list_filter = ("action", "created_at")
    search_fields = ("action", "target_type", "target_id", "actor__username")
    readonly_fields = (
        "actor",
        "action",
        "target_type",
        "target_id",
        "details",
        "ip_address",
        "created_at",
    )

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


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
