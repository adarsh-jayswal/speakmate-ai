from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class LearnerProfile(Base):
    """Individual learner profile belonging to an authenticated user (e.g., family members)."""

    __tablename__ = "learner_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    category: Mapped[str] = mapped_column(String(60), default="College Student", nullable=False)
    level: Mapped[str] = mapped_column(String(60), default="Complete Beginner", nullable=False)
    preferred_explanation_language: Mapped[str] = mapped_column(
        String(40), default="Both Hindi + English", nullable=False
    )
    target_language: Mapped[str] = mapped_column(String(40), default="English", nullable=False)
    goals_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    kid_safe_mode: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    streak_days: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    user = relationship("User", back_populates="learner_profiles")
    lesson_progress = relationship(
        "LearningProgress",
        back_populates="learner_profile",
        cascade="all, delete-orphan",
    )
    daily_activities = relationship(
        "DailyActivity",
        back_populates="learner_profile",
        cascade="all, delete-orphan",
    )
    quiz_results = relationship(
        "QuizResult",
        back_populates="learner_profile",
        cascade="all, delete-orphan",
    )
