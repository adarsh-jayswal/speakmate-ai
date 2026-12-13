import json
from typing import List

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.learner_profile import LearnerProfile
from app.schemas.learner_profile import ProfileCreate, ProfileResponse, ProfileUpdate


CHILD_SAFE_CATEGORIES = {"Nursery / LKG / UKG", "Class 1–5", "Class 1-5"}


def default_kid_safe_mode(category: str, age: int | None) -> bool:
    if (category or "").strip() in CHILD_SAFE_CATEGORIES:
        return True
    if age is not None and age <= 12:
        return True
    return False


def serialize_profile(profile: LearnerProfile) -> ProfileResponse:
    try:
        goals = json.loads(profile.goals_json or "[]")
        if not isinstance(goals, list):
            goals = []
    except json.JSONDecodeError:
        goals = []

    return ProfileResponse(
        id=profile.id,
        user_id=profile.user_id,
        name=profile.name,
        age=profile.age,
        category=profile.category,
        level=profile.level,
        preferred_explanation_language=profile.preferred_explanation_language,
        target_language=profile.target_language,
        goals=goals,
        is_active=profile.is_active,
        kid_safe_mode=bool(getattr(profile, "kid_safe_mode", False)),
        streak_days=profile.streak_days,
        created_at=profile.created_at,
        updated_at=profile.updated_at,
    )


def get_owned_profile(db: Session, user_id: int, profile_id: int) -> LearnerProfile:
    profile = (
        db.query(LearnerProfile)
        .filter(LearnerProfile.id == profile_id, LearnerProfile.user_id == user_id)
        .first()
    )
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Learner profile not found.",
        )
    return profile


def create_profile(db: Session, user_id: int, payload: ProfileCreate) -> ProfileResponse:
    existing_count = (
        db.query(LearnerProfile).filter(LearnerProfile.user_id == user_id).count()
    )
    kid_safe = (
        payload.kid_safe_mode
        if payload.kid_safe_mode is not None
        else default_kid_safe_mode(payload.category, payload.age)
    )

    profile = LearnerProfile(
        user_id=user_id,
        name=payload.name.strip(),
        age=payload.age,
        category=payload.category.strip(),
        level=payload.level.strip(),
        preferred_explanation_language=payload.preferred_explanation_language.strip(),
        target_language=payload.target_language.strip(),
        goals_json=json.dumps(payload.goals),
        is_active=(existing_count == 0),
        kid_safe_mode=kid_safe,
    )
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return serialize_profile(profile)


def list_profiles(db: Session, user_id: int) -> List[ProfileResponse]:
    profiles = (
        db.query(LearnerProfile)
        .filter(LearnerProfile.user_id == user_id)
        .order_by(LearnerProfile.is_active.desc(), LearnerProfile.created_at.asc())
        .all()
    )
    return [serialize_profile(p) for p in profiles]


def update_profile(
    db: Session, user_id: int, profile_id: int, payload: ProfileUpdate
) -> ProfileResponse:
    profile = get_owned_profile(db, user_id, profile_id)
    update_data = payload.model_dump(exclude_unset=True)

    if "goals" in update_data:
        profile.goals_json = json.dumps(update_data.pop("goals") or [])

    for field, value in update_data.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(profile, field, value)

    db.commit()
    db.refresh(profile)
    return serialize_profile(profile)


def delete_profile(db: Session, user_id: int, profile_id: int) -> None:
    profile = get_owned_profile(db, user_id, profile_id)
    was_active = profile.is_active
    db.delete(profile)
    db.commit()

    if was_active:
        next_profile = (
            db.query(LearnerProfile)
            .filter(LearnerProfile.user_id == user_id)
            .order_by(LearnerProfile.created_at.asc())
            .first()
        )
        if next_profile is not None:
            next_profile.is_active = True
            db.commit()


def activate_profile(db: Session, user_id: int, profile_id: int) -> ProfileResponse:
    target = get_owned_profile(db, user_id, profile_id)

    db.query(LearnerProfile).filter(LearnerProfile.user_id == user_id).update(
        {LearnerProfile.is_active: False}
    )
    target.is_active = True
    db.commit()
    db.refresh(target)
    return serialize_profile(target)
