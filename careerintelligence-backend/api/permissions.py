
from rest_framework.permissions import BasePermission

from .models import AdministratorProfile, SystemAdministration


def _is_admin(user):
    """Return True for Django staff and superuser accounts."""
    return bool(
        user
        and user.is_authenticated
        and (user.is_staff or user.is_superuser)
    )


class BaseRolePermission(BasePermission):
    """
    Base permission for users with a specific Career Intelligence role.
    """

    allowed_roles = ()

    def has_permission(self, request, view):
        user = request.user

        if not user or not user.is_authenticated:
            return False

        profile = getattr(user, "career_profile", None)

        if profile is None:
            return False

        if profile.role not in self.allowed_roles:
            return False

        # University accounts must be verified before accessing
        # any university-protected endpoint.
        if profile.role == "university":
            university = getattr(profile, "university_profile", None)
            return bool(university and university.is_verified)

        return True


class IsStudent(BaseRolePermission):
    """Allow only student accounts."""
    allowed_roles = ("student",)


class IsEmployer(BaseRolePermission):
    """Allow only employer accounts."""
    allowed_roles = ("employer",)


class IsUniversity(BaseRolePermission):
    """Allow only university accounts."""
    allowed_roles = ("university",)


class IsStudentOrUniversity(BaseRolePermission):
    """Allow students and university accounts."""
    allowed_roles = ("student", "university")


class IsEmployerOrUniversity(BaseRolePermission):
    """Allow employers and university accounts."""
    allowed_roles = ("employer", "university")


class IsCareerAdmin(BasePermission):
    """Allow Django staff and superuser accounts."""

    def has_permission(self, request, view):
        return _is_admin(request.user)


class BaseOwnedRecordPermission(BaseRolePermission):
    """
    Base class for permissions that check both account role
    and ownership of an individual database record.
    """

    def has_permission(self, request, view):
        return (
            _is_admin(request.user)
            or super().has_permission(request, view)
        )

    def has_object_permission(self, request, view, obj):
        if _is_admin(request.user):
            return True

        profile = getattr(request.user, "career_profile", None)

        if profile is None or profile.role not in self.allowed_roles:
            return False

        return self.owns_record(request.user, profile, obj)

    def owns_record(self, user, profile, obj):
        raise NotImplementedError(
            "Subclasses must implement owns_record()."
        )


class IsStudentRecordOwner(BaseOwnedRecordPermission):
    """
    Students can access their own profiles, skills, documents,
    applications and student-linked analyses.
    """

    allowed_roles = ("student",)

    def owns_record(self, user, profile, obj):
        student = getattr(profile, "student_profile", None)

        if student is None:
            return False

        model_name = obj._meta.model_name

        if model_name == "studentprofile":
            return obj.pk == student.pk

        if model_name in (
            "studentskill",
            "studentdocument",
            "jobapplication",
        ):
            return getattr(obj, "student_id", None) == student.pk

        if model_name == "intelligenceanalysis":
            return (
                getattr(obj, "student_id", None) == student.pk
                and getattr(obj, "created_by_id", None)
                in (None, user.pk)
            )

        return False


class IsEmployerRecordOwner(BaseOwnedRecordPermission):
    """
    Employers can access their own profile, vacancies,
    vacancy skills and applications to their vacancies.
    """

    allowed_roles = ("employer",)

    def owns_record(self, user, profile, obj):
        employer = getattr(profile, "employer_profile", None)

        if employer is None:
            return False

        model_name = obj._meta.model_name

        if model_name == "employerprofile":
            return obj.pk == employer.pk

        if model_name == "vacancy":
            return obj.employer_id == employer.pk

        if model_name == "vacancyskill":
            return obj.vacancy.employer_id == employer.pk

        if model_name == "jobapplication":
            return obj.vacancy.employer_id == employer.pk

        # Private student analyses are not automatically
        # accessible to employers.
        return False


class IsUniversityRecordOwner(BaseOwnedRecordPermission):
    """
    Universities can access their own institution profile
    and student profiles linked to that institution.

    Access to private student documents and applications
    requires a separate access policy.
    """

    allowed_roles = ("university",)

    def owns_record(self, user, profile, obj):
        university = getattr(profile, "university_profile", None)

        if university is None:
            return False

        model_name = obj._meta.model_name

        if model_name == "universityprofile":
            return obj.pk == university.pk

        if model_name == "studentprofile":
            return obj.university_id == university.pk

        return False

class IsSkillCatalogueReviewer(BasePermission):
    """
    Allow university users and Django administrators
    to review discovered catalogue skills.
    """

    def has_permission(self, request, view):
        user = request.user

        if not user or not user.is_authenticated:
            return False

        if user.is_staff or user.is_superuser:
            return True

        profile = getattr(user, "career_profile", None)

        if profile is None or profile.role != "university":
            return False

        university = getattr(profile, "university_profile", None)
        return bool(university and university.is_verified)



# ============================================================
# CENTRAL ADMINISTRATOR PERMISSIONS
# ============================================================

def is_system_owner(user):
    """Only the account recorded as the active system owner qualifies."""
    if not user or not user.is_authenticated:
        return False

    try:
        profile = user.administrator_profile
    except AdministratorProfile.DoesNotExist:
        return False

    return bool(
        profile.is_active
        and profile.role == AdministratorProfile.Role.OWNER
        and SystemAdministration.objects.filter(
            key="primary",
            owner=user,
        ).exists()
    )


class BaseAdministratorPermission(BasePermission):
    """
    Requires an active administrator profile and the specified Django
    permission. The verified system owner has all administrator powers.
    """

    permission_codename = None

    def has_permission(self, request, view):
        user = request.user

        if not user or not user.is_authenticated:
            return False

        if is_system_owner(user):
            return True

        try:
            profile = user.administrator_profile
        except AdministratorProfile.DoesNotExist:
            return False

        if not profile.is_active:
            return False

        if not self.permission_codename:
            return False

        # An administrator can never exceed the permissions allowed
        # by their assigned role, even through direct or extra group grants.
        from .administrator_services import ROLE_PERMISSIONS

        allowed_permissions = ROLE_PERMISSIONS.get(profile.role, ())
        if self.permission_codename not in allowed_permissions:
            return False

        # Do not use user.has_perm() here: Django superusers bypass
        # individual permissions automatically. Only explicit grants count.
        from django.contrib.auth.models import Permission

        permission = Permission.objects.filter(
            content_type__app_label="api",
            codename=self.permission_codename,
        ).first()

        if permission is None:
            return False

        directly_assigned = user.user_permissions.filter(
            pk=permission.pk
        ).exists()

        group_assigned = user.groups.filter(
            permissions=permission
        ).exists()

        return directly_assigned or group_assigned


class IsSystemOwner(BasePermission):
    def has_permission(self, request, view):
        return is_system_owner(request.user)


class CanManageAdministrators(BaseAdministratorPermission):
    permission_codename = "manage_administrators"


class CanTransferSystemOwnership(BaseAdministratorPermission):
    permission_codename = "transfer_system_ownership"


class CanReviewSkillCatalogue(BaseAdministratorPermission):
    permission_codename = "review_skill_catalogue"


class CanManageUniversities(BaseAdministratorPermission):
    permission_codename = "manage_universities"


class CanManageCareers(BaseAdministratorPermission):
    permission_codename = "manage_careers"


class CanManageEmployers(BaseAdministratorPermission):
    permission_codename = "manage_employers"


class CanManageSupport(BaseAdministratorPermission):
    permission_codename = "manage_support"


class CanViewAdministrationAudit(BaseAdministratorPermission):
    permission_codename = "view_administration_audit"
