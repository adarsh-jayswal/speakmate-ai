from typing import List, Literal, Optional
from pydantic import BaseModel, Field


SupportedTargetLanguage = Literal["English", "Japanese", "French", "German"]
SupportedExplanationLanguage = Literal[
    "Hindi",
    "English",
    "Hinglish",
    "Both Hindi + English",
]


class LearnerContextPayload(BaseModel):
    """Sanitized pedagogical profile context (contains no PII)."""

    target_language: str
    proficiency_level: str
    preferred_explanation_language: str
    age_group: str
    category: str
    kid_safe_mode: bool = False


class ConversationTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=1500)


# -------------------- 1. Ask AI Teacher --------------------
class AskTeacherRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=1500)
    target_language: Optional[SupportedTargetLanguage] = None
    explanation_language: Optional[SupportedExplanationLanguage] = None
    learner_profile_id: Optional[int] = Field(default=None, gt=0)
    history: List[ConversationTurn] = Field(default_factory=list, max_length=10)


class TeacherExample(BaseModel):
    main: str
    sub: str


class TeacherGeminiOutput(BaseModel):
    correct: str
    script: str = ""
    pronunciation: str = ""
    hindi: str
    english: str
    grammar: str
    examples: List[TeacherExample] = Field(default_factory=list)
    practice: str


class AskTeacherResponse(TeacherGeminiOutput):
    learner_context: LearnerContextPayload
    model_used: str


# -------------------- 2. AI Speaking Partner --------------------
class SpeakingPartnerRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1500)
    topic: str = Field(default="Daily Routine", min_length=1, max_length=120)
    conversation_id: Optional[str] = Field(default=None, max_length=80)
    target_language: Optional[SupportedTargetLanguage] = None
    explanation_language: Optional[SupportedExplanationLanguage] = None
    learner_profile_id: Optional[int] = Field(default=None, gt=0)
    history: List[ConversationTurn] = Field(default_factory=list, max_length=16)


class SpeakingPartnerGeminiOutput(BaseModel):
    badge: str
    corrected: str
    script: str = ""
    pronunciation: str = ""
    meaning: str
    why: str
    next_prompt: str


class SpeakingPartnerResponse(SpeakingPartnerGeminiOutput):
    conversation_id: str
    learner_context: LearnerContextPayload
    model_used: str


# -------------------- 3. Multilingual Translator --------------------
class TranslateRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=1500)
    source_language: Literal[
        "Hindi",
        "Hinglish",
        "Hindi / Hinglish",
        "English",
        "Japanese",
        "French",
        "German",
    ] = "Hindi / Hinglish"
    target_language: Literal["English", "Japanese", "French", "German", "Hindi"] = "English"
    explanation_language: Optional[SupportedExplanationLanguage] = None
    learner_profile_id: Optional[int] = Field(default=None, gt=0)


class WordBreakdownItem(BaseModel):
    term: str
    meaning: str


class TranslateGeminiOutput(BaseModel):
    translated: str
    script: str = ""
    pronunciation: str = ""
    hindi_meaning: str
    structure: str
    grammar_explanation: str
    words: List[WordBreakdownItem] = Field(default_factory=list)
    alternatives: List[str] = Field(default_factory=list)


class TranslateResponse(TranslateGeminiOutput):
    learner_context: LearnerContextPayload
    model_used: str


# -------------------- 4. Homework Assistant --------------------
class HomeworkRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=2500)
    category: str = Field(default="School Homework", min_length=1, max_length=100)
    target_language: Optional[SupportedTargetLanguage] = None
    explanation_language: Optional[SupportedExplanationLanguage] = None
    learner_profile_id: Optional[int] = Field(default=None, gt=0)


class HomeworkGeminiOutput(BaseModel):
    tag: str
    answer: str
    why: str
    steps: List[str] = Field(default_factory=list)
    extra_explain: str
    examples: List[str] = Field(default_factory=list)
    practice: str


class HomeworkResponse(HomeworkGeminiOutput):
    question: str
    learner_context: LearnerContextPayload
    model_used: str


# -------------------- 5. Writing Assistant --------------------
class WritingReviewRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=4000)
    category: str = Field(default="Paragraph Writing", min_length=1, max_length=100)
    topic: str = Field(default="", max_length=160)
    writing_level: str = Field(default="", max_length=80)
    target_language: Optional[SupportedTargetLanguage] = None
    explanation_language: Optional[SupportedExplanationLanguage] = None
    learner_profile_id: Optional[int] = Field(default=None, gt=0)


class WritingReviewGeminiOutput(BaseModel):
    badge: str
    corrected: str
    mistakes_text: str
    suggestion: str
    vocabulary_suggestions: List[str] = Field(default_factory=list)
    hindi: str


class WritingReviewResponse(WritingReviewGeminiOutput):
    original: str
    learner_context: LearnerContextPayload
    model_used: str


# -------------------- 6. Voice Audio Transcription Fallback --------------------
class AudioTranscribeGeminiOutput(BaseModel):
    transcript: str = ""
    detected_language: str = ""
    confidence_note: str = ""


class AudioTranscribeResponse(AudioTranscribeGeminiOutput):
    target_language: str
    model_used: str


# -------------------- 7. Diagnostic Health Check --------------------
class GeminiDiagnosticModelResult(BaseModel):
    model: str
    status: Literal["ok", "unavailable", "rate_limited", "timeout", "error"]
    latency_ms: float
    detail: str = ""


class GeminiHealthResponse(BaseModel):
    status: Literal["connected", "degraded", "unavailable", "unconfigured"]
    configured: bool
    primary_model: str
    fallback_models: List[str] = Field(default_factory=list)
    active_model: Optional[str] = None
    probe_results: List[GeminiDiagnosticModelResult] = Field(default_factory=list)
