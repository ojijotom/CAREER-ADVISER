from types import SimpleNamespace

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group, Permission
from django.core.exceptions import ValidationError
from django.db import transaction

from .models import (
    AdministratorProfile,
    AdministratorAuditLog,
    SystemAdministration,
)

User = get_user_model()

ROLE_PERMISSIONS = {
    AdministratorProfile.Role.SUPER_ADMIN: [
        "manage_administrators",
        "manage_universities",
        "manage_careers",
        "manage_employers",
        "manage_support",
        "view_administration_audit",
        "review_skill_catalogue",
    ],
    AdministratorProfile.Role.UNIVERSITY_ADMIN: ["manage_universities"],
    AdministratorProfile.Role.CAREER_ADMIN: [
        "manage_careers", "review_skill_catalogue"
    ],
    AdministratorProfile.Role.EMPLOYER_ADMIN: ["manage_employers"],
    AdministratorProfile.Role.SUPPORT_ADMIN: ["manage_support"],
    AdministratorProfile.Role.AUDITOR: ["view_administration_audit"],
}


def _require_management_permission(actor):
    from .permissions import CanManageAdministrators

    request = SimpleNamespace(user=actor)

    if not CanManageAdministrators().has_permission(request, None):
        raise ValidationError("You cannot manage administrators.")


def _get_role_group(role):
    if role not in ROLE_PERMISSIONS:
        raise ValidationError("This administrator role cannot be appointed.")

    group, _ = Group.objects.get_or_create(
        name=f"Career Intelligence: {role}"
    )

    permissions = Permission.objects.filter(
        content_type__app_label="api",
        codename__in=ROLE_PERMISSIONS[role],
    )

    if permissions.count() != len(ROLE_PERMISSIONS[role]):
        raise ValidationError("Administrator permissions are missing. Check migrations.")

    group.permissions.set(permissions)
    return group


def _remove_career_intelligence_role_groups(user):
    user.groups.remove(
        *Group.objects.filter(
            name__startswith="Career Intelligence: "
        )
    )


@transaction.atomic
def appoint_administrator(*, actor, user, role):
    if not actor or not actor.is_authenticated:
        raise ValidationError("Authentication is required.")

    _require_management_permission(actor)

    if role == AdministratorProfile.Role.OWNER:
        raise ValidationError("Use the ownership-transfer process.")

    if user == actor:
        raise ValidationError("You cannot appoint yourself.")

    if not user.is_active:
        raise ValidationError("The selected account is inactive.")

    if AdministratorProfile.objects.filter(user=user).exists():
        raise ValidationError("This user is already an administrator.")

    actor_profile = AdministratorProfile.objects.filter(
        user=actor,
        is_active=True,
    ).first()

    if actor_profile is None:
        raise ValidationError("The appointing administrator profile is missing.")

    profile = AdministratorProfile.objects.create(
        user=user,
        role=role,
        appointed_by=actor_profile,
    )

    user.groups.add(_get_role_group(role))

    AdministratorAuditLog.objects.create(
        actor=actor,
        action="administrator_appointed",
        target_type="User",
        target_id=str(user.pk),
        details={"role": role},
    )

    return profile


@transaction.atomic
def deactivate_administrator(*, actor, user):
    if not actor or not actor.is_authenticated:
        raise ValidationError("Authentication is required.")

    _require_management_permission(actor)

    if user == actor:
        raise ValidationError("You cannot deactivate your own account.")

    profile = AdministratorProfile.objects.select_for_update().filter(
        user=user
    ).first()

    if profile is None:
        raise ValidationError("Administrator profile not found.")

    if profile.role == AdministratorProfile.Role.OWNER:
        raise ValidationError("Transfer ownership before deactivating the owner.")

    profile.is_active = False
    profile.save(update_fields=["is_active", "updated_at"])

    _remove_career_intelligence_role_groups(user)

    AdministratorAuditLog.objects.create(
        actor=actor,
        action="administrator_deactivated",
        target_type="User",
        target_id=str(user.pk),
        details={"role": profile.role},
    )

    return profile


@transaction.atomic
def transfer_system_ownership(*, actor, new_owner, confirmation, current_password):
    from .permissions import is_system_owner

    if not is_system_owner(actor):
        raise ValidationError("Only the current system owner can transfer ownership.")

    if confirmation != "TRANSFER OWNERSHIP":
        raise ValidationError("The ownership transfer confirmation is invalid.")

    if not current_password or not actor.check_password(current_password):
        raise ValidationError("The current owner's password is incorrect.")

    if not new_owner or not new_owner.is_active:
        raise ValidationError("The new owner account must be active.")

    if new_owner == actor:
        raise ValidationError("The selected user is already the owner.")

    current_record = SystemAdministration.objects.select_for_update().filter(
        key="primary"
    ).first()

    if current_record is None or current_record.owner_id != actor.pk:
        raise ValidationError("The ownership record is invalid.")

    previous_profile = AdministratorProfile.objects.select_for_update().filter(
        user=actor
    ).first()

    new_profile = AdministratorProfile.objects.select_for_update().filter(
        user=new_owner
    ).first()

    if previous_profile is None or not previous_profile.is_active:
        raise ValidationError("The current owner profile is invalid.")

    if new_profile is None or not new_profile.is_active:
        raise ValidationError("The new owner must already be an active administrator.")

    previous_profile.role = AdministratorProfile.Role.SUPER_ADMIN
    previous_profile.save(update_fields=["role", "updated_at"])

    new_profile.role = AdministratorProfile.Role.OWNER
    new_profile.save(update_fields=["role", "updated_at"])

    _remove_career_intelligence_role_groups(new_owner)
    _remove_career_intelligence_role_groups(actor)
    actor.groups.add(_get_role_group(AdministratorProfile.Role.SUPER_ADMIN))

    current_record.owner = new_owner
    current_record.save(update_fields=["owner", "updated_at"])

    AdministratorAuditLog.objects.create(
        actor=actor,
        action="system_ownership_transferred",
        target_type="User",
        target_id=str(new_owner.pk),
        details={
            "previous_owner_id": actor.pk,
            "new_owner_id": new_owner.pk,
        },
    )

    return current_record


@transaction.atomic
def change_administrator_role(*, actor, user, role):
    if not actor or not actor.is_authenticated:
        raise ValidationError("Authentication is required.")

    _require_management_permission(actor)

    if user == actor:
        raise ValidationError("You cannot change your own administrator role.")

    if role not in ROLE_PERMISSIONS:
        raise ValidationError("Invalid administrator role.")

    profile = AdministratorProfile.objects.select_for_update().filter(
        user=user,
        is_active=True,
    ).first()

    if profile is None:
        raise ValidationError("An active administrator profile was not found.")

    if profile.role == AdministratorProfile.Role.OWNER:
        raise ValidationError("The system owner's role can only change through ownership transfer.")

    old_role = profile.role
    new_group = _get_role_group(role)

    _remove_career_intelligence_role_groups(user)

    profile.role = role
    profile.save(update_fields=["role", "updated_at"])
    user.groups.add(new_group)

    AdministratorAuditLog.objects.create(
        actor=actor,
        action="administrator_role_changed",
        target_type="User",
        target_id=str(user.pk),
        details={"previous_role": old_role, "new_role": role},
    )

    return profile


@transaction.atomic
def reactivate_administrator(*, actor, user):
    if not actor or not actor.is_authenticated:
        raise ValidationError("Authentication is required.")

    _require_management_permission(actor)

    if user == actor:
        raise ValidationError("You cannot reactivate your own administrator account.")

    if not user.is_active:
        raise ValidationError("The user account itself is inactive.")

    profile = AdministratorProfile.objects.select_for_update().filter(
        user=user,
    ).first()

    if profile is None:
        raise ValidationError("Administrator profile not found.")

    if profile.role == AdministratorProfile.Role.OWNER:
        raise ValidationError("The owner account cannot be reactivated through this operation.")

    if profile.is_active:
        raise ValidationError("This administrator is already active.")

    group = _get_role_group(profile.role)

    profile.is_active = True
    profile.save(update_fields=["is_active", "updated_at"])
    user.groups.add(group)

    AdministratorAuditLog.objects.create(
        actor=actor,
        action="administrator_reactivated",
        target_type="User",
        target_id=str(user.pk),
        details={"role": profile.role},
    )

    return profile
