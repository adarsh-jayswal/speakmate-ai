from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.schemas.learner_profile import ProfileResponse
from app.schemas.progress import (
    DailyActivityResponse,
    LearningProgressResponse,
    QuizResultResponse,
)


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120, examples=["Arjun Sharma"])
    email: EmailStr = Field(..., examples=["arjun.sharma@example.com"])
    password: str = Field(..., min_length=8, max_length=128, examples=["StrongPass123"])


class LoginRequest(BaseModel):
    email: EmailStr = Field(..., examples=["arjun.sharma@example.com"])
    password: str = Field(..., min_length=6, max_length=128, examples=["StrongPass123"])


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: EmailStr
    is_active: bool
    email_verified: bool
    created_at: datetime
    updated_at: datetime


class AuthSessionResponse(BaseModel):
    authenticated: bool = True
    token_type: str = "cookie"
    expires_in_minutes: int
    csrf_token: str
    user: UserResponse
    message: Optional[str] = None


class CsrfResponse(BaseModel):
    csrf_token: str
    authenticated: bool = False
    user: Optional[UserResponse] = None


class VerifyEmailRequest(BaseModel):
    token: str = Field(..., min_length=10, max_length=256)


class ResendVerificationRequest(BaseModel):
    email: Optional[EmailStr] = None


class ForgotPasswordRequest(BaseModel):
    email: EmailStr = Field(..., examples=["arjun.sharma@example.com"])


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=10, max_length=256)
    new_password: str = Field(..., min_length=8, max_length=128)


class MessageResponse(BaseModel):
    message: str


class DevOutboxResponse(BaseModel):
    messages: List[dict] = Field(default_factory=list)


class AccountDeleteRequest(BaseModel):
    password: str = Field(..., min_length=6, max_length=128)


class ExportedProfileData(BaseModel):
    profile: ProfileResponse
    lessons: List[LearningProgressResponse] = Field(default_factory=list)
    quiz_results: List[QuizResultResponse] = Field(default_factory=list)
    daily_activities: List[DailyActivityResponse] = Field(default_factory=list)


class UserExportResponse(BaseModel):
    exported_at: datetime
    account: UserResponse
    learner_profiles: List[ExportedProfileData] = Field(default_factory=list)
