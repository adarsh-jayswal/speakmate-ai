from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


class ProfileCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100, examples=["Aarav Sharma"])
    age: Optional[int] = Field(default=None, ge=3, le=120, examples=[20])
    category: str = Field(default="College Student", max_length=60, examples=["College Student"])
    level: str = Field(default="Complete Beginner", max_length=60, examples=["Basic Understanding"])
    preferred_explanation_language: str = Field(
        default="Both Hindi + English",
        max_length=40,
        examples=["Both Hindi + English"],
    )
    target_language: str = Field(
        default="English",
        max_length=40,
        examples=["English"],
    )
    goals: List[str] = Field(
        default_factory=list,
        examples=[["Speaking English confidently.", "Interview preparation."]],
    )
    kid_safe_mode: Optional[bool] = Field(
        default=None,
        description="Enable child-friendly AI guardrails. Defaults to True for young learners.",
    )


class ProfileUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    age: Optional[int] = Field(default=None, ge=3, le=120)
    category: Optional[str] = Field(default=None, max_length=60)
    level: Optional[str] = Field(default=None, max_length=60)
    preferred_explanation_language: Optional[str] = Field(default=None, max_length=40)
    target_language: Optional[str] = Field(default=None, max_length=40)
    goals: Optional[List[str]] = None
    kid_safe_mode: Optional[bool] = None


class ProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    name: str
    age: Optional[int] = None
    category: str
    level: str
    preferred_explanation_language: str
    target_language: str
    goals: List[str] = Field(default_factory=list)
    is_active: bool
    kid_safe_mode: bool = False
    streak_days: int
    created_at: datetime
    updated_at: datetime


class SwitchProfileResponse(BaseModel):
    message: str
    active_profile: ProfileResponse
