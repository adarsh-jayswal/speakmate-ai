from datetime import date, datetime, timezone

from sqlalchemy import Boolean, Date, DateTime, Float, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class LearningProgress(Base):
    """Per-lesson progress and completion status for a learner profile."""

    __tablename__ = "learning_progress"
    __table_args__ = (
        UniqueConstraint(
            "learner_profile_id",
            "language",
            "lesson_key",
            name="uq_learner_language_lesson",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    learner_profile_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("learner_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    language: Mapped[str] = mapped_column(String(40), default="English", nullable=False)
    module_key: Mapped[str] = mapped_column(String(80), nullable=False)
    lesson_key: Mapped[str] = mapped_column(String(100), nullable=False)
    lesson_title: Mapped[str] = mapped_column(String(160), nullable=False)
    progress_percent: Mapped[int] = mapped_column(Integer, default=100, nullable=False)
    completed: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    minutes_spent: Mapped[int] = mapped_column(Integer, default=5, nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    learner_profile = relationship("LearnerProfile", back_populates="lesson_progress")


class DailyActivity(Base):
    """Daily learning activity log for streak and chart tracking."""

    __tablename__ = "daily_activities"
    __table_args__ = (
        UniqueConstraint(
            "learner_profile_id",
            "activity_date",
            name="uq_learner_activity_date",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    learner_profile_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("learner_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    activity_date: Mapped[date] = mapped_column(Date, default=lambda: datetime.now(timezone.utc).date(), nullable=False)
    minutes_practiced: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    lessons_completed: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    words_learned: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    quizzes_taken: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    learner_profile = relationship("LearnerProfile", back_populates="daily_activities")


class QuizResult(Base):
    """Quiz submission score and accuracy for a learner profile."""

    __tablename__ = "quiz_results"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    learner_profile_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("learner_profiles.id", ondelete="CASCADE"), nullable=False, index=True
    )
    language: Mapped[str] = mapped_column(String(40), default="English", nullable=False)
    quiz_type: Mapped[str] = mapped_column(String(60), nullable=False)
    topic: Mapped[str] = mapped_column(String(120), nullable=False)
    score: Mapped[int] = mapped_column(Integer, nullable=False)
    total_questions: Mapped[int] = mapped_column(Integer, nullable=False)
    accuracy_percent: Mapped[float] = mapped_column(Float, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    learner_profile = relationship("LearnerProfile", back_populates="quiz_results")
