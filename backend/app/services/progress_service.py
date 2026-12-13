from datetime import date, datetime, timedelta, timezone
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.learner_profile import LearnerProfile
from app.models.progress import DailyActivity, LearningProgress, QuizResult
from app.schemas.progress import (
    DailyActivityRequest,
    DailyActivityResponse,
    LearnerProgressSummary,
    LearningProgressResponse,
    LessonCompletionRequest,
    QuizResultCreate,
    QuizResultResponse,
)
from app.services.profile_service import get_owned_profile


def resolve_safe_activity_date(client_date: Optional[date] = None) -> date:
    """Resolve the learner's calendar date safely within +/-1 day of UTC.

    This respects local midnight across UTC-12..UTC+14 while preventing arbitrary
    past/future date backdating.
    """
    utc_today = datetime.now(timezone.utc).date()
    if client_date is not None and abs((client_date - utc_today).days) <= 1:
        return client_date
    return utc_today


def recompute_learner_streak(
    db: Session,
    profile: LearnerProfile,
    reference_date: Optional[date] = None,
) -> int:
    """Compute consecutive active learning days ending today or yesterday."""
    rows = (
        db.query(DailyActivity)
        .filter(DailyActivity.learner_profile_id == profile.id)
        .all()
    )
    active_dates = {
        row.activity_date
        for row in rows
        if (
            (row.minutes_practiced or 0) > 0
            or (row.lessons_completed or 0) > 0
            or (row.quizzes_taken or 0) > 0
            or (row.words_learned or 0) > 0
        )
    }

    if not active_dates:
        profile.streak_days = 0
        return 0

    anchor = resolve_safe_activity_date(reference_date)
    # Consider activity only up to the anchor date (or latest recorded if slightly ahead in timezone)
    eligible_dates = {d for d in active_dates if d <= anchor + timedelta(days=1)}
    if not eligible_dates:
        profile.streak_days = 0
        return 0

    latest = max(eligible_dates)
    if (anchor - latest).days > 1:
        # Learner missed at least one full day without practicing today -> streak broken
        profile.streak_days = 0
        return 0

    streak = 0
    cursor = latest
    while cursor in eligible_dates:
        streak += 1
        cursor -= timedelta(days=1)

    profile.streak_days = streak
    return streak


def _upsert_today_activity(
    db: Session,
    learner_profile_id: int,
    activity_date,
    minutes_delta: int = 0,
    lessons_delta: int = 0,
    words_delta: int = 0,
    quizzes_delta: int = 0,
) -> DailyActivity:
    row = (
        db.query(DailyActivity)
        .filter(
            DailyActivity.learner_profile_id == learner_profile_id,
            DailyActivity.activity_date == activity_date,
        )
        .first()
    )
    if row is None:
        row = DailyActivity(
            learner_profile_id=learner_profile_id,
            activity_date=activity_date,
            minutes_practiced=minutes_delta,
            lessons_completed=lessons_delta,
            words_learned=words_delta,
            quizzes_taken=quizzes_delta,
        )
        db.add(row)
    else:
        row.minutes_practiced += minutes_delta
        row.lessons_completed += lessons_delta
        row.words_learned += words_delta
        row.quizzes_taken += quizzes_delta
    return row


def save_lesson_completion(
    db: Session, user_id: int, payload: LessonCompletionRequest
) -> LearningProgressResponse:
    profile = get_owned_profile(db, user_id, payload.learner_profile_id)
    now = datetime.now(timezone.utc)

    record = (
        db.query(LearningProgress)
        .filter(
            LearningProgress.learner_profile_id == profile.id,
            LearningProgress.language == payload.language.strip(),
            LearningProgress.lesson_key == payload.lesson_key.strip(),
        )
        .first()
    )

    was_already_completed = False
    if record is None:
        record = LearningProgress(
            learner_profile_id=profile.id,
            language=payload.language.strip(),
            module_key=payload.module_key.strip(),
            lesson_key=payload.lesson_key.strip(),
            lesson_title=payload.lesson_title.strip(),
            progress_percent=payload.progress_percent,
            completed=payload.completed,
            minutes_spent=payload.minutes_spent,
            completed_at=now if payload.completed else None,
        )
        db.add(record)
    else:
        was_already_completed = record.completed
        record.module_key = payload.module_key.strip()
        record.lesson_title = payload.lesson_title.strip()
        record.progress_percent = max(record.progress_percent, payload.progress_percent)
        record.completed = record.completed or payload.completed
        record.minutes_spent += payload.minutes_spent
        if record.completed and record.completed_at is None:
            record.completed_at = now

    lessons_delta = 1 if (payload.completed and not was_already_completed) else 0
    activity_date = resolve_safe_activity_date(payload.client_date)
    _upsert_today_activity(
        db=db,
        learner_profile_id=profile.id,
        activity_date=activity_date,
        minutes_delta=payload.minutes_spent,
        lessons_delta=lessons_delta,
        words_delta=5 if lessons_delta else 0,
    )
    db.flush()
    recompute_learner_streak(db, profile, reference_date=activity_date)

    db.commit()
    db.refresh(record)
    return LearningProgressResponse.model_validate(record)


def save_quiz_result(
    db: Session, user_id: int, payload: QuizResultCreate
) -> QuizResultResponse:
    if payload.score > payload.total_questions:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Quiz score cannot exceed total_questions.",
        )

    profile = get_owned_profile(db, user_id, payload.learner_profile_id)
    accuracy = round((payload.score / payload.total_questions) * 100.0, 2)

    quiz = QuizResult(
        learner_profile_id=profile.id,
        language=payload.language.strip(),
        quiz_type=payload.quiz_type.strip(),
        topic=payload.topic.strip(),
        score=payload.score,
        total_questions=payload.total_questions,
        accuracy_percent=accuracy,
    )
    db.add(quiz)

    activity_date = resolve_safe_activity_date(payload.client_date)
    _upsert_today_activity(
        db=db,
        learner_profile_id=profile.id,
        activity_date=activity_date,
        minutes_delta=2,
        quizzes_delta=1,
    )
    db.flush()
    recompute_learner_streak(db, profile, reference_date=activity_date)

    db.commit()
    db.refresh(quiz)
    return QuizResultResponse.model_validate(quiz)


def track_daily_activity(
    db: Session, user_id: int, payload: DailyActivityRequest
) -> DailyActivityResponse:
    profile = get_owned_profile(db, user_id, payload.learner_profile_id)
    target_date = resolve_safe_activity_date(payload.activity_date)

    activity = _upsert_today_activity(
        db=db,
        learner_profile_id=profile.id,
        activity_date=target_date,
        minutes_delta=payload.minutes_practiced,
        lessons_delta=payload.lessons_completed,
        words_delta=payload.words_learned,
        quizzes_delta=payload.quizzes_taken,
    )
    db.flush()
    recompute_learner_streak(db, profile, reference_date=target_date)

    db.commit()
    db.refresh(activity)
    return DailyActivityResponse.model_validate(activity)


def get_learner_progress_summary(
    db: Session,
    user_id: int,
    profile_id: int,
    client_date: Optional[date] = None,
) -> LearnerProgressSummary:
    profile = get_owned_profile(db, user_id, profile_id)
    prev_streak = profile.streak_days
    current_streak = recompute_learner_streak(db, profile, reference_date=client_date)
    if current_streak != prev_streak:
        db.commit()

    lessons = (
        db.query(LearningProgress)
        .filter(LearningProgress.learner_profile_id == profile.id)
        .order_by(LearningProgress.updated_at.desc())
        .all()
    )
    quizzes = (
        db.query(QuizResult)
        .filter(QuizResult.learner_profile_id == profile.id)
        .order_by(QuizResult.created_at.desc())
        .all()
    )
    activities = (
        db.query(DailyActivity)
        .filter(DailyActivity.learner_profile_id == profile.id)
        .order_by(DailyActivity.activity_date.desc())
        .all()
    )

    completed_lessons = sum(1 for item in lessons if item.completed)
    total_quizzes = len(quizzes)
    avg_accuracy = (
        round(sum(q.accuracy_percent for q in quizzes) / total_quizzes, 2)
        if total_quizzes > 0
        else 0.0
    )
    total_minutes = sum(a.minutes_practiced for a in activities)
    total_words = sum(a.words_learned for a in activities)

    return LearnerProgressSummary(
        learner_profile_id=profile.id,
        learner_name=profile.name,
        streak_days=profile.streak_days,
        total_lessons_completed=completed_lessons,
        total_quizzes_taken=total_quizzes,
        average_quiz_accuracy=avg_accuracy,
        total_minutes_practiced=total_minutes,
        total_words_learned=total_words,
        lessons=[LearningProgressResponse.model_validate(l) for l in lessons],
        recent_quizzes=[QuizResultResponse.model_validate(q) for q in quizzes],
        daily_activities=[DailyActivityResponse.model_validate(a) for a in activities],
    )
