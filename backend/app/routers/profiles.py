from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_verified_user
from app.database import get_db
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.learner_profile import (
    ProfileCreate,
    ProfileResponse,
    ProfileUpdate,
    SwitchProfileResponse,
)
from app.services import profile_service

router = APIRouter(prefix="/api/v1/profiles", tags=["Learner Profiles"])


@router.post(
    "",
    response_model=ProfileResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new learner profile",
)
def create_learner_profile(
    payload: ProfileCreate,
    current_user: User = Depends(get_verified_user),
    db: Session = Depends(get_db),
):
    return profile_service.create_profile(db, current_user.id, payload)


@router.get(
    "",
    response_model=List[ProfileResponse],
    summary="Get all learner profiles for the authenticated user",
)
def get_learner_profiles(
    current_user: User = Depends(get_verified_user),
    db: Session = Depends(get_db),
):
    return profile_service.list_profiles(db, current_user.id)


@router.get(
    "/{profile_id}",
    response_model=ProfileResponse,
    summary="Get a specific learner profile",
)
def get_learner_profile(
    profile_id: int,
    current_user: User = Depends(get_verified_user),
    db: Session = Depends(get_db),
):
    profile = profile_service.get_owned_profile(db, current_user.id, profile_id)
    return profile_service.serialize_profile(profile)


@router.patch(
    "/{profile_id}",
    response_model=ProfileResponse,
    summary="Update a learner profile",
)
def update_learner_profile(
    profile_id: int,
    payload: ProfileUpdate,
    current_user: User = Depends(get_verified_user),
    db: Session = Depends(get_db),
):
    return profile_service.update_profile(db, current_user.id, profile_id, payload)


@router.delete(
    "/{profile_id}",
    response_model=MessageResponse,
    summary="Delete a learner profile",
)
def delete_learner_profile(
    profile_id: int,
    current_user: User = Depends(get_verified_user),
    db: Session = Depends(get_db),
):
    profile_service.delete_profile(db, current_user.id, profile_id)
    return MessageResponse(message="Learner profile deleted successfully.")


@router.post(
    "/{profile_id}/activate",
    response_model=SwitchProfileResponse,
    summary="Switch active learner profile",
)
def switch_active_profile(
    profile_id: int,
    current_user: User = Depends(get_verified_user),
    db: Session = Depends(get_db),
):
    active = profile_service.activate_profile(db, current_user.id, profile_id)
    return SwitchProfileResponse(
        message=f"Switched active learner profile to {active.name}.",
        active_profile=active,
    )
