from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.shortcuts import get_object_or_404

from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import AdministratorProfile, AdministratorAuditLog
from .permissions import (
    CanManageAdministrators,
    CanViewAdministrationAudit,
)
from .administrator_services import (
    appoint_administrator,
    deactivate_administrator,
    change_administrator_role,
    reactivate_administrator,
    transfer_system_ownership,
    ROLE_PERMISSIONS,
)

User = get_user_model()


def administrator_profile_data(profile):
    return {
        "id": profile.pk,
        "user_id": profile.user_id,
        "username": profile.user.get_username(),
        "email": profile.user.email,
        "first_name": profile.user.first_name,
        "last_name": profile.user.last_name,
        "role": profile.role,
        "is_active": profile.is_active,
        "appointed_by": (
            profile.appointed_by.user.get_username()
            if profile.appointed_by_id
            else None
        ),
        "appointed_at": (
            profile.appointed_at.isoformat()
            if profile.appointed_at
            else None
        ),
    }


class AdministratorListCreateView(APIView):
    permission_classes = [IsAuthenticated, CanManageAdministrators]

    def get(self, request):
        profiles = (
            AdministratorProfile.objects
            .select_related("user", "appointed_by__user")
            .order_by("user__username")
        )

        return Response({
            "count": profiles.count(),
            "administrators": [
                administrator_profile_data(profile)
                for profile in profiles
            ],
        })

    def post(self, request):
        user_id = request.data.get("user_id")
        role = request.data.get("role")

        if not user_id or not role:
            return Response(
                {"detail": "user_id and role are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        allowed_roles = {
            choice[0]
            for choice in AdministratorProfile.Role.choices
            if choice[0] != AdministratorProfile.Role.OWNER
        }

        if role not in allowed_roles:
            return Response(
                {"detail": "Invalid administrator role."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = get_object_or_404(User, pk=user_id)

        try:
            profile = appoint_administrator(
                actor=request.user,
                user=user,
                role=role,
            )
        except ValidationError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {
                "message": "Administrator appointed successfully.",
                "administrator": administrator_profile_data(profile),
            },
            status=status.HTTP_201_CREATED,
        )


class AdministratorDeactivateView(APIView):
    permission_classes = [IsAuthenticated, CanManageAdministrators]

    def post(self, request, user_id):
        user = get_object_or_404(User, pk=user_id)

        try:
            profile = deactivate_administrator(
                actor=request.user,
                user=user,
            )
        except ValidationError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response({
            "message": "Administrator deactivated successfully.",
            "administrator": administrator_profile_data(profile),
        })


class AdministratorAuditListView(APIView):
    permission_classes = [IsAuthenticated, CanViewAdministrationAudit]

    def get(self, request):
        logs = (
            AdministratorAuditLog.objects
            .select_related("actor")
            .order_by("-created_at")[:200]
        )

        return Response({
            "count": len(logs),
            "audit_logs": [
                {
                    "id": log.pk,
                    "actor": (
                        log.actor.get_username()
                        if log.actor_id
                        else None
                    ),
                    "action": log.action,
                    "target_type": log.target_type,
                    "target_id": log.target_id,
                    "details": log.details,
                    "ip_address": log.ip_address,
                    "created_at": log.created_at.isoformat(),
                }
                for log in logs
            ],
        })

class AdministratorRoleChangeView(APIView):
    permission_classes = [IsAuthenticated, CanManageAdministrators]

    def post(self, request, user_id):
        user = get_object_or_404(User, pk=user_id)
        role = request.data.get("role")

        if not role:
            return Response(
                {"detail": "role is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if role not in ROLE_PERMISSIONS:
            return Response(
                {"detail": "Invalid administrator role."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            profile = change_administrator_role(
                actor=request.user,
                user=user,
                role=role,
            )
        except ValidationError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response({
            "message": "Administrator role updated successfully.",
            "administrator": administrator_profile_data(profile),
        })


class AdministratorReactivateView(APIView):
    permission_classes = [IsAuthenticated, CanManageAdministrators]

    def post(self, request, user_id):
        user = get_object_or_404(User, pk=user_id)

        try:
            profile = reactivate_administrator(
                actor=request.user,
                user=user,
            )
        except ValidationError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response({
            "message": "Administrator reactivated successfully.",
            "administrator": administrator_profile_data(profile),
        })


class SystemOwnershipTransferView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        new_owner_id = request.data.get("new_owner_id")
        confirmation = request.data.get("confirmation")
        current_password = request.data.get("current_password")

        if not new_owner_id or not confirmation or not current_password:
            return Response(
                {
                    "detail": (
                        "new_owner_id, confirmation and current_password "
                        "are required."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        new_owner = get_object_or_404(User, pk=new_owner_id)

        try:
            record = transfer_system_ownership(
                actor=request.user,
                new_owner=new_owner,
                confirmation=confirmation,
                current_password=current_password,
            )
        except ValidationError as exc:
            return Response(
                {"detail": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response({
            "message": "System ownership transferred successfully.",
            "owner": {
                "id": record.owner_id,
                "username": record.owner.get_username(),
            },
        })
