from typing import Optional
from sqlalchemy.orm import Session

from app.models.learner_profile import LearnerProfile
from app.schemas.ai import LearnerContextPayload
from app.services.profile_service import get_owned_profile

SUPPORTED_TARGET_LANGUAGES = {"English", "Japanese", "French", "German"}
SUPPORTED_EXPLANATION_LANGUAGES = {
    "Hindi",
    "English",
    "Hinglish",
    "Both Hindi + English",
}


def anonymize_age_group(age: Optional[int]) -> str:
    """Convert raw numeric age into a broad pedagogical age bracket (no PII)."""
    if age is None:
        return "general"
    if age <= 6:
        return "early-childhood (3-6)"
    if age <= 12:
        return "child (7-12)"
    if age <= 17:
        return "teen (13-17)"
    if age <= 24:
        return "young-adult (18-24)"
    return "adult (25+)"


def resolve_learner_context(
    db: Session,
    user_id: int,
    learner_profile_id: Optional[int] = None,
    target_language_override: Optional[str] = None,
    explanation_language_override: Optional[str] = None,
) -> LearnerContextPayload:
    """Resolve active or requested learner profile into anonymized AI context.

    Important: School/learner category only influences relatable examples and tone.
    It must NEVER be used to infer or override the learner's stated language proficiency.
    """
    profile: Optional[LearnerProfile] = None
    if learner_profile_id is not None:
        profile = get_owned_profile(db, user_id, learner_profile_id)
    else:
        profile = (
            db.query(LearnerProfile)
            .filter(LearnerProfile.user_id == user_id)
            .order_by(LearnerProfile.is_active.desc(), LearnerProfile.created_at.asc())
            .first()
        )

    target_lang = target_language_override or (
        profile.target_language if profile and profile.target_language else "English"
    )
    if target_lang not in SUPPORTED_TARGET_LANGUAGES and target_lang != "Hindi":
        target_lang = "English"

    explanation_lang = explanation_language_override or (
        profile.preferred_explanation_language
        if profile and profile.preferred_explanation_language
        else "Both Hindi + English"
    )
    if explanation_lang not in SUPPORTED_EXPLANATION_LANGUAGES:
        explanation_lang = "Both Hindi + English"

    proficiency = (
        profile.level.strip()
        if profile and profile.level and profile.level.strip()
        else "Beginner"
    )
    category = (
        profile.category.strip()
        if profile and profile.category and profile.category.strip()
        else "Self Learner"
    )
    age_group = anonymize_age_group(profile.age if profile else None)

    kid_safe = bool(getattr(profile, "kid_safe_mode", False)) if profile else False

    return LearnerContextPayload(
        target_language=target_lang,
        proficiency_level=proficiency,
        preferred_explanation_language=explanation_lang,
        age_group=age_group,
        category=category,
        kid_safe_mode=kid_safe,
    )
