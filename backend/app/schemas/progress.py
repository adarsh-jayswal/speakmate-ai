from datetime import date, datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


class LessonCompletionRequest(BaseModel):
    learner_profile_id: int = Field(..., gt=0)
    language: str = Field(default="English", min_length=2, max_length=40)
    module_key: str = Field(..., min_length=1, max_length=80, examples=["learn-from-zero"])
    lesson_key: str = Field(..., min_length=1, max_length=100, examples=["cat-fruits"])
    lesson_title: str = Field(..., min_length=1, max_length=160, examples=["Fruits & Vegetables"])
    progress_percent: int = Field(default=100, ge=0, le=100)
    completed: bool = Field(default=True)
    minutes_spent: int = Field(default=5, ge=0, le=600)
    client_date: Optional[date] = None


class LearningProgressResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    learner_profile_id: int
    language: str
    module_key: str
    lesson_key: str
    lesson_title: str
    progress_percent: int
    completed: bool
    minutes_spent: int
    completed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


class QuizResultCreate(BaseModel):
    learner_profile_id: int = Field(..., gt=0)
    language: str = Field(default="English", min_length=2, max_length=40)
    quiz_type: str = Field(..., min_length=1, max_length=60, examples=["grammar-quiz"])
    topic: str = Field(..., min_length=1, max_length=120, examples=["Present Tense"])
    score: int = Field(..., ge=0)
    total_questions: int = Field(..., gt=0)
    client_date: Optional[date] = None


class QuizResultResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    learner_profile_id: int
    language: str
    quiz_type: str
    topic: str
    score: int
    total_questions: int
    accuracy_percent: float
    created_at: datetime


class DailyActivityRequest(BaseModel):
    learner_profile_id: int = Field(..., gt=0)
    activity_date: Optional[date] = None
    minutes_practiced: int = Field(default=5, ge=0, le=600)
    lessons_completed: int = Field(default=0, ge=0, le=100)
    words_learned: int = Field(default=0, ge=0, le=500)
    quizzes_taken: int = Field(default=0, ge=0, le=100)


class DailyActivityResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    learner_profile_id: int
    activity_date: date
    minutes_practiced: int
    lessons_completed: int
    words_learned: int
    quizzes_taken: int
    updated_at: datetime


class LearnerProgressSummary(BaseModel):
    learner_profile_id: int
    learner_name: str
    streak_days: int
    total_lessons_completed: int
    total_quizzes_taken: int
    average_quiz_accuracy: float
    total_minutes_practiced: int
    total_words_learned: int
    lessons: List[LearningProgressResponse]
    recent_quizzes: List[QuizResultResponse]
    daily_activities: List[DailyActivityResponse]
