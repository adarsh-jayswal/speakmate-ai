from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_verified_user
from app.database import get_db
from app.models.user import User
from app.schemas.progress import (
    DailyActivityRequest,
    DailyActivityResponse,
    LearnerProgressSummary,
    LearningProgressResponse,
    LessonCompletionRequest,
    QuizResultCreate,
    QuizResultResponse,
)
from app.services import progress_service

router = APIRouter(prefix="/api/v1/progress", tags=["Learning Progress"])


@router.post(
    "/lessons",
    response_model=LearningProgressResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Save lesson completion for a learner profile",
)
def record_lesson_completion(
    payload: LessonCompletionRequest,
    current_user: User = Depends(get_verified_user),
    db: Session = Depends(get_db),
):
    return progress_service.save_lesson_completion(db, current_user.id, payload)


@router.post(
    "/quizzes",
    response_model=QuizResultResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Save quiz result for a learner profile",
)
def record_quiz_result(
    payload: QuizResultCreate,
    current_user: User = Depends(get_verified_user),
    db: Session = Depends(get_db),
):
    return progress_service.save_quiz_result(db, current_user.id, payload)


@router.post(
    "/daily-activity",
    response_model=DailyActivityResponse,
    summary="Track daily learning activity for a learner profile",
)
def record_daily_activity(
    payload: DailyActivityRequest,
    current_user: User = Depends(get_verified_user),
    db: Session = Depends(get_db),
):
    return progress_service.track_daily_activity(db, current_user.id, payload)


@router.get(
    "/{profile_id}",
    response_model=LearnerProgressSummary,
    summary="Retrieve learner-specific progress summary",
)
def get_learner_progress(
    profile_id: int,
    client_date: Optional[date] = Query(default=None),
    current_user: User = Depends(get_verified_user),
    db: Session = Depends(get_db),
):
    return progress_service.get_learner_progress_summary(
        db, current_user.id, profile_id, client_date=client_date
    )
