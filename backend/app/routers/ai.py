from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.dependencies import get_verified_user
from app.database import get_db
from app.models.user import User
from app.schemas.ai import (
    AskTeacherRequest,
    AskTeacherResponse,
    AudioTranscribeGeminiOutput,
    AudioTranscribeResponse,
    GeminiHealthResponse,
    HomeworkGeminiOutput,
    HomeworkRequest,
    HomeworkResponse,
    SpeakingPartnerGeminiOutput,
    SpeakingPartnerRequest,
    SpeakingPartnerResponse,
    TeacherGeminiOutput,
    TranslateGeminiOutput,
    TranslateRequest,
    TranslateResponse,
    WritingReviewGeminiOutput,
    WritingReviewRequest,
    WritingReviewResponse,
)
from app.services.audio_service import validate_audio_to_part
from app.services.gemini_service import (
    ai_rate_limiter,
    diagnose_gemini_connectivity,
    generate_structured_response,
)
from app.services.image_service import validate_image_to_part
from app.services.language_service import (
    SUPPORTED_EXPLANATION_LANGUAGES,
    SUPPORTED_TARGET_LANGUAGES,
    resolve_learner_context,
)
from app.services.prompt_service import (
    build_ask_teacher_image_prompts,
    build_ask_teacher_prompts,
    build_audio_transcribe_prompts,
    build_homework_image_prompts,
    build_homework_prompts,
    build_speaking_partner_prompts,
    build_translate_prompts,
    build_writing_review_prompts,
)

router = APIRouter(prefix="/api/v1/ai", tags=["AI Learning Assistant"])


def get_rate_limited_user(
    current_user: User = Depends(get_verified_user),
) -> User:
    settings = get_settings()
    ai_rate_limiter.check(
        subject_key=current_user.id,
        max_requests=settings.AI_RATE_LIMIT_REQUESTS,
        window_seconds=settings.AI_RATE_LIMIT_WINDOW_SECONDS,
    )
    return current_user


@router.get(
    "/health",
    response_model=GeminiHealthResponse,
    summary="Authenticated diagnostic probe for Gemini API connectivity and fallback models",
)
async def ai_diagnostic_health(
    _current_user: User = Depends(get_rate_limited_user),
):
    result = await run_in_threadpool(diagnose_gemini_connectivity)
    return GeminiHealthResponse(**result)


@router.post(
    "/ask-teacher",
    response_model=AskTeacherResponse,
    summary="Ask the AI Language Teacher a question",
)
def ask_ai_teacher(
    payload: AskTeacherRequest,
    current_user: User = Depends(get_rate_limited_user),
    db: Session = Depends(get_db),
):
    learner_ctx = resolve_learner_context(
        db=db,
        user_id=current_user.id,
        learner_profile_id=payload.learner_profile_id,
        target_language_override=payload.target_language,
        explanation_language_override=payload.explanation_language,
    )
    sys_prompt, user_prompt = build_ask_teacher_prompts(payload, learner_ctx)
    output, model_used = generate_structured_response(
        system_instruction=sys_prompt,
        user_prompt=user_prompt,
        response_schema=TeacherGeminiOutput,
        temperature=0.4,
    )
    return AskTeacherResponse(
        **output.model_dump(),
        learner_context=learner_ctx,
        model_used=model_used,
    )


@router.post(
    "/speaking-partner",
    response_model=SpeakingPartnerResponse,
    summary="Practice topic-based conversation with grammar correction",
)
def ai_speaking_partner(
    payload: SpeakingPartnerRequest,
    current_user: User = Depends(get_rate_limited_user),
    db: Session = Depends(get_db),
):
    learner_ctx = resolve_learner_context(
        db=db,
        user_id=current_user.id,
        learner_profile_id=payload.learner_profile_id,
        target_language_override=payload.target_language,
        explanation_language_override=payload.explanation_language,
    )
    sys_prompt, user_prompt = build_speaking_partner_prompts(payload, learner_ctx)
    output, model_used = generate_structured_response(
        system_instruction=sys_prompt,
        user_prompt=user_prompt,
        response_schema=SpeakingPartnerGeminiOutput,
        temperature=0.5,
    )
    return SpeakingPartnerResponse(
        **output.model_dump(),
        conversation_id=payload.conversation_id or "default",
        learner_context=learner_ctx,
        model_used=model_used,
    )


@router.post(
    "/translate",
    response_model=TranslateResponse,
    summary="Multilingual sentence translation with grammar breakdown",
)
def ai_translate(
    payload: TranslateRequest,
    current_user: User = Depends(get_rate_limited_user),
    db: Session = Depends(get_db),
):
    target_override = (
        payload.target_language
        if payload.target_language != "Hindi"
        else None
    )
    learner_ctx = resolve_learner_context(
        db=db,
        user_id=current_user.id,
        learner_profile_id=payload.learner_profile_id,
        target_language_override=target_override,
        explanation_language_override=payload.explanation_language,
    )
    sys_prompt, user_prompt = build_translate_prompts(payload, learner_ctx)
    output, model_used = generate_structured_response(
        system_instruction=sys_prompt,
        user_prompt=user_prompt,
        response_schema=TranslateGeminiOutput,
        temperature=0.3,
    )
    return TranslateResponse(
        **output.model_dump(),
        learner_context=learner_ctx,
        model_used=model_used,
    )


@router.post(
    "/homework",
    response_model=HomeworkResponse,
    summary="Solve language homework step by step",
)
def ai_homework_helper(
    payload: HomeworkRequest,
    current_user: User = Depends(get_rate_limited_user),
    db: Session = Depends(get_db),
):
    learner_ctx = resolve_learner_context(
        db=db,
        user_id=current_user.id,
        learner_profile_id=payload.learner_profile_id,
        target_language_override=payload.target_language,
        explanation_language_override=payload.explanation_language,
    )
    sys_prompt, user_prompt = build_homework_prompts(payload, learner_ctx)
    output, model_used = generate_structured_response(
        system_instruction=sys_prompt,
        user_prompt=user_prompt,
        response_schema=HomeworkGeminiOutput,
        temperature=0.35,
    )
    return HomeworkResponse(
        **output.model_dump(),
        question=payload.question.strip(),
        learner_context=learner_ctx,
        model_used=model_used,
    )


@router.post(
    "/writing-review",
    response_model=WritingReviewResponse,
    summary="Review paragraphs, essays, emails, and letters",
)
def ai_writing_review(
    payload: WritingReviewRequest,
    current_user: User = Depends(get_rate_limited_user),
    db: Session = Depends(get_db),
):
    learner_ctx = resolve_learner_context(
        db=db,
        user_id=current_user.id,
        learner_profile_id=payload.learner_profile_id,
        target_language_override=payload.target_language,
        explanation_language_override=payload.explanation_language,
    )
    sys_prompt, user_prompt = build_writing_review_prompts(payload, learner_ctx)
    output, model_used = generate_structured_response(
        system_instruction=sys_prompt,
        user_prompt=user_prompt,
        response_schema=WritingReviewGeminiOutput,
        temperature=0.35,
    )
    return WritingReviewResponse(
        **output.model_dump(),
        original=payload.text.strip(),
        learner_context=learner_ctx,
        model_used=model_used,
    )


def _normalize_optional_choice(
    value: Optional[str], allowed: set[str], field_name: str
) -> Optional[str]:
    clean = (value or "").strip()
    if not clean:
        return None
    if clean not in allowed:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Unsupported {field_name}: {clean}.",
        )
    return clean


@router.post(
    "/homework-image",
    response_model=HomeworkResponse,
    summary="Solve a homework question from an uploaded image (JPG, JPEG, PNG, WEBP)",
)
async def ai_homework_image_helper(
    image: UploadFile = File(...),
    question: str = Form(default="", max_length=1500),
    category: str = Form(default="School Homework", max_length=100),
    target_language: Optional[str] = Form(default=None),
    explanation_language: Optional[str] = Form(default=None),
    learner_profile_id: Optional[int] = Form(default=None),
    current_user: User = Depends(get_rate_limited_user),
    db: Session = Depends(get_db),
):
    if learner_profile_id is not None and learner_profile_id <= 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="learner_profile_id must be a positive integer.",
        )

    target_override = _normalize_optional_choice(
        target_language, SUPPORTED_TARGET_LANGUAGES, "target_language"
    )
    explanation_override = _normalize_optional_choice(
        explanation_language, SUPPORTED_EXPLANATION_LANGUAGES, "explanation_language"
    )

    image_part, _mime, _size = await validate_image_to_part(image)

    learner_ctx = resolve_learner_context(
        db=db,
        user_id=current_user.id,
        learner_profile_id=learner_profile_id,
        target_language_override=target_override,
        explanation_language_override=explanation_override,
    )
    clean_category = category.strip() or "School Homework"
    clean_question = question.strip()
    sys_prompt, user_prompt = build_homework_image_prompts(
        clean_question, clean_category, learner_ctx
    )
    output, model_used = await run_in_threadpool(
        generate_structured_response,
        system_instruction=sys_prompt,
        user_prompt=user_prompt,
        response_schema=HomeworkGeminiOutput,
        temperature=0.3,
        image_part=image_part,
    )
    display_question = clean_question or f"Uploaded image ({image.filename or 'homework'})"
    return HomeworkResponse(
        **output.model_dump(),
        question=display_question,
        learner_context=learner_ctx,
        model_used=model_used,
    )


@router.post(
    "/ask-teacher-image",
    response_model=AskTeacherResponse,
    summary="Analyze a textbook page, exercise, or screenshot with AI Teacher",
)
async def ai_ask_teacher_image(
    image: UploadFile = File(...),
    question: str = Form(default="", max_length=1500),
    target_language: Optional[str] = Form(default=None),
    explanation_language: Optional[str] = Form(default=None),
    learner_profile_id: Optional[int] = Form(default=None),
    current_user: User = Depends(get_rate_limited_user),
    db: Session = Depends(get_db),
):
    if learner_profile_id is not None and learner_profile_id <= 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="learner_profile_id must be a positive integer.",
        )

    target_override = _normalize_optional_choice(
        target_language, SUPPORTED_TARGET_LANGUAGES, "target_language"
    )
    explanation_override = _normalize_optional_choice(
        explanation_language, SUPPORTED_EXPLANATION_LANGUAGES, "explanation_language"
    )

    image_part, _mime, _size = await validate_image_to_part(image)

    learner_ctx = resolve_learner_context(
        db=db,
        user_id=current_user.id,
        learner_profile_id=learner_profile_id,
        target_language_override=target_override,
        explanation_language_override=explanation_override,
    )
    clean_question = question.strip()
    sys_prompt, user_prompt = build_ask_teacher_image_prompts(
        clean_question, learner_ctx
    )
    output, model_used = await run_in_threadpool(
        generate_structured_response,
        system_instruction=sys_prompt,
        user_prompt=user_prompt,
        response_schema=TeacherGeminiOutput,
        temperature=0.35,
        image_part=image_part,
    )
    return AskTeacherResponse(
        **output.model_dump(),
        learner_context=learner_ctx,
        model_used=model_used,
    )


@router.post(
    "/transcribe-audio",
    response_model=AudioTranscribeResponse,
    summary="Transcribe recorded voice audio using Gemini multimodal audio understanding",
)
async def ai_transcribe_audio(
    audio: UploadFile = File(...),
    target_language: Optional[str] = Form(default=None),
    learner_profile_id: Optional[int] = Form(default=None),
    current_user: User = Depends(get_rate_limited_user),
    db: Session = Depends(get_db),
):
    if learner_profile_id is not None and learner_profile_id <= 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="learner_profile_id must be a positive integer.",
        )

    target_override = _normalize_optional_choice(
        target_language, SUPPORTED_TARGET_LANGUAGES, "target_language"
    )

    audio_part, _mime, _size = await validate_audio_to_part(audio)

    learner_ctx = resolve_learner_context(
        db=db,
        user_id=current_user.id,
        learner_profile_id=learner_profile_id,
        target_language_override=target_override,
    )
    sys_prompt, user_prompt = build_audio_transcribe_prompts(learner_ctx)
    output, model_used = await run_in_threadpool(
        generate_structured_response,
        system_instruction=sys_prompt,
        user_prompt=user_prompt,
        response_schema=AudioTranscribeGeminiOutput,
        temperature=0.1,
        media_part=audio_part,
    )
    return AudioTranscribeResponse(
        **output.model_dump(),
        target_language=learner_ctx.target_language,
        model_used=model_used,
    )

