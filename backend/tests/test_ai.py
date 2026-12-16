import json
import os
import tempfile
from types import SimpleNamespace
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from google.genai import errors as genai_errors
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"
os.environ["SECRET_KEY"] = "test-secret-key-for-ai-pytest-suite-2026"
os.environ["GEMINI_API_KEY"] = "test-fake-gemini-key-only-for-mocking"

import app.models  # noqa: E402, F401
from app.core.config import get_settings  # noqa: E402
from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.services.email_service import dev_email_outbox  # noqa: E402
from app.services.gemini_service import ai_rate_limiter  # noqa: E402
from app.services.rate_limiter import auth_rate_limiter  # noqa: E402
from tests.auth_helpers import register_verify_and_login  # noqa: E402

test_engine = create_engine(
    os.environ["DATABASE_URL"],
    connect_args={"check_same_thread": False},
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(scope="module", autouse=True)
def setup_database():
    get_settings.cache_clear()
    app.dependency_overrides[get_db] = override_get_db
    Base.metadata.create_all(bind=test_engine)
    yield
    Base.metadata.drop_all(bind=test_engine)
    app.dependency_overrides.pop(get_db, None)
    test_engine.dispose()
    if os.path.exists(_tmp_db.name):
        os.remove(_tmp_db.name)


@pytest.fixture(autouse=True)
def reset_limiter():
    ai_rate_limiter.reset()
    auth_rate_limiter.reset()
    dev_email_outbox.clear()
    get_settings.cache_clear()


client = TestClient(app)


def _create_verified_session(email: str, full_name: str = "Riya Verma"):
    return register_verify_and_login(app, email=email, full_name=full_name)


class FakeGenAIClient:
    def __init__(self, handler):
        self.calls = []
        self._handler = handler
        self.models = self

    def generate_content(self, *, model, contents, config):
        self.calls.append({"model": model, "contents": contents, "config": config})
        return self._handler(model=model, contents=contents, config=config)


def test_ai_endpoints_require_authentication():
    endpoints = [
        ("/api/v1/ai/ask-teacher", {"question": "What is a noun?"}),
        ("/api/v1/ai/speaking-partner", {"message": "Hello"}),
        ("/api/v1/ai/translate", {"text": "Namaste"}),
        ("/api/v1/ai/homework", {"question": "Translate this"}),
        ("/api/v1/ai/writing-review", {"text": "My school is nice."}),
    ]
    for path, body in endpoints:
        res = client.post(path, json=body)
        assert res.status_code == 401


def test_all_five_ai_features_and_languages_with_personalization():
    s = _create_verified_session("ai_learner@example.com", "Riya SecretName")

    # Class 10 student who explicitly has Complete Beginner proficiency
    prof = s.post(
        "/api/v1/profiles",
        json={
            "name": "Riya SecretProfileName",
            "age": 15,
            "category": "Class 9–10",
            "level": "Complete Beginner",
            "preferred_explanation_language": "Hinglish",
            "target_language": "Japanese",
            "goals": ["Daily conversation."],
        },
    ).json()

    def smart_handler(*, model, contents, config):
        schema_name = config.response_schema.__name__
        if schema_name == "TeacherGeminiOutput":
            payload = {
                "correct": "Use polite masu-form verbs for beginners.",
                "script": "おはようございます",
                "pronunciation": "Ohayou gozaimasu",
                "hindi": "Subah ke greeting ke liye 'Ohayou gozaimasu' bolte hain.",
                "english": "Polite way to say Good Morning in Japanese.",
                "grammar": "Add 'gozaimasu' for politeness.",
                "examples": [
                    {"main": "おはようございます", "sub": "Good morning"},
                    {"main": "こんにちは", "sub": "Hello"},
                ],
                "practice": "Say Good Morning politely in Japanese.",
            }
        elif schema_name == "SpeakingPartnerGeminiOutput":
            payload = {
                "badge": "Great try!",
                "corrected": "私は学校へ行きます。",
                "script": "わたしは がっこうへ いきます。",
                "pronunciation": "Watashi wa gakkou e ikimasu.",
                "meaning": "Main school jaata hoon.",
                "why": "Use particle 'e' for direction toward school.",
                "next_prompt": "What do you study at school?",
            }
        elif schema_name == "TranslateGeminiOutput":
            payload = {
                "translated": "今日、大学に行かなければなりません。",
                "script": "今日、大学に行かなければなりません。",
                "pronunciation": "Kyou, daigaku ni ikanakereba narimasen.",
                "hindi_meaning": "Hindi Meaning: मुझे आज कॉलेज जाना है।",
                "structure": "Time + Place + に + Verb",
                "grammar_explanation": "Uses polite obligation pattern ~nakereba narimasen.",
                "words": [
                    {"term": "今日", "meaning": "Aaj"},
                    {"term": "大学", "meaning": "College"},
                ],
                "alternatives": ["Kyou wa daigaku e ikimasu."],
            }
        elif schema_name == "HomeworkGeminiOutput":
            payload = {
                "tag": "Simple Present",
                "answer": "I go to school every day.",
                "why": "Daily habits use Simple Present.",
                "steps": ["Find Subject: I", "Find Verb: go", "Add time: every day"],
                "extra_explain": "Roz ke kaam ke liye base verb lagta hai.",
                "examples": ["I study daily.", "She walks to school."],
                "practice": "Translate: Main roz paani peeta hoon.",
            }
        else:
            payload = {
                "badge": "2 Grammar Corrections",
                "corrected": "The name of my school is Sunrise Public School. It has a playground.",
                "mistakes_text": "'It have' -> 'It has'.",
                "suggestion": "Add one concluding line about your teachers.",
                "vocabulary_suggestions": ["spacious playground", "dedicated teachers"],
                "hindi": "'It' ke saath 'has' ka use hota hai.",
            }
        return SimpleNamespace(text=json.dumps(payload), parsed=None)

    fake_client = FakeGenAIClient(smart_handler)

    with patch("app.services.gemini_service._create_client", return_value=fake_client):
        # 1. Ask Teacher across all 4 languages
        for lang in ("English", "Japanese", "French", "German"):
            res = s.post(
                "/api/v1/ai/ask-teacher",
                json={
                    "question": "How do I greet politely?",
                    "target_language": lang,
                    "explanation_language": "Hindi",
                    "learner_profile_id": prof["id"],
                    "history": [{"role": "user", "content": "Hello teacher"}],
                },
            )
            assert res.status_code == 200
            body = res.json()
            assert body["learner_context"]["proficiency_level"] == "Complete Beginner"
            assert body["learner_context"]["age_group"] == "teen (13-17)"
            assert body["model_used"] == get_settings().GEMINI_MODEL

        # 2. Speaking Partner with conversation context
        sp = s.post(
            "/api/v1/ai/speaking-partner",
            json={
                "message": "Watashi wa gakkou ikimasu.",
                "topic": "Daily Routine",
                "conversation_id": "conv-profile-1",
                "learner_profile_id": prof["id"],
                "history": [
                    {"role": "user", "content": "Hi"},
                    {"role": "assistant", "content": "Hello! What is your routine?"},
                ],
            },
        )
        assert sp.status_code == 200
        assert sp.json()["conversation_id"] == "conv-profile-1"
        assert sp.json()["pronunciation"] == "Watashi wa gakkou e ikimasu."

        # 3. Translator
        tr = s.post(
            "/api/v1/ai/translate",
            json={
                "text": "Mujhe aaj college jaana hai.",
                "source_language": "Hindi / Hinglish",
                "target_language": "Japanese",
                "learner_profile_id": prof["id"],
            },
        )
        assert tr.status_code == 200
        assert len(tr.json()["words"]) == 2

        # 4. Homework
        hw = s.post(
            "/api/v1/ai/homework",
            json={
                "question": "Translate: Main roz school jaata hoon.",
                "category": "Hindi to English Translation",
                "learner_profile_id": prof["id"],
            },
        )
        assert hw.status_code == 200
        assert len(hw.json()["steps"]) == 3

        # 5. Writing Review
        wr = s.post(
            "/api/v1/ai/writing-review",
            json={
                "text": "My school name is Sunrise Public School. It have a playground.",
                "category": "Paragraph Writing",
                "topic": "My School",
                "learner_profile_id": prof["id"],
            },
        )
        assert wr.status_code == 200
        assert "spacious playground" in wr.json()["vocabulary_suggestions"]

    # Verify PII (email, full name, profile name) is NEVER sent to Gemini prompts
    for call in fake_client.calls:
        combined = f"{call['config'].system_instruction}\n{call['contents']}"
        assert "ai_learner@example.com" not in combined
        assert "Riya SecretName" not in combined
        assert "Riya SecretProfileName" not in combined
        assert "Complete Beginner" in combined


def test_ai_error_handling_and_rate_limiting():
    s = _create_verified_session("ai_errors@example.com")

    # 1. Missing API key returns 503 without exposing secret
    with patch.dict(os.environ, {"GEMINI_API_KEY": "your_gemini_api_key_here"}):
        get_settings.cache_clear()
        res_missing = s.post(
            "/api/v1/ai/ask-teacher",
            json={"question": "Test missing key"},
        )
        assert res_missing.status_code == 503
        assert "not configured" in res_missing.json()["detail"].lower()
    get_settings.cache_clear()

    # 2. Invalid API key mapped to 503
    def invalid_key_handler(**_kwargs):
        raise genai_errors.APIError(
            403,
            {"error": {"message": "API key not valid", "status": "PERMISSION_DENIED"}},
            None,
        )

    with patch(
        "app.services.gemini_service._create_client",
        return_value=FakeGenAIClient(invalid_key_handler),
    ):
        res = s.post(
            "/api/v1/ai/ask-teacher",
            json={"question": "Test invalid key"},
        )
        assert res.status_code == 503

    # 3. Quota exceeded mapped to 429
    def quota_handler(**_kwargs):
        raise genai_errors.APIError(
            429,
            {"error": {"message": "Quota exceeded", "status": "RESOURCE_EXHAUSTED"}},
            None,
        )

    with patch(
        "app.services.gemini_service._create_client",
        return_value=FakeGenAIClient(quota_handler),
    ):
        res = s.post(
            "/api/v1/ai/ask-teacher",
            json={"question": "Test quota"},
        )
        assert res.status_code == 429

    # 4. Empty AI response mapped to 502
    with patch(
        "app.services.gemini_service._create_client",
        return_value=FakeGenAIClient(lambda **_kw: SimpleNamespace(text="", parsed=None)),
    ):
        res = s.post(
            "/api/v1/ai/ask-teacher",
            json={"question": "Test empty"},
        )
        assert res.status_code == 502

    # 5. Network timeout mapped to 504
    def timeout_handler(**_kwargs):
        raise TimeoutError("timed out")

    with patch(
        "app.services.gemini_service._create_client",
        return_value=FakeGenAIClient(timeout_handler),
    ):
        res = s.post(
            "/api/v1/ai/ask-teacher",
            json={"question": "Test timeout"},
        )
        assert res.status_code == 504

    # 6. Input length limit validation
    too_long = "a" * 1501
    res_len = s.post(
        "/api/v1/ai/ask-teacher",
        json={"question": too_long},
    )
    assert res_len.status_code == 422

    # 7. Per-user rate limiter blocks excess requests cleanly with 429
    ai_rate_limiter.reset()
    with patch.dict(os.environ, {"AI_RATE_LIMIT_REQUESTS": "2", "AI_RATE_LIMIT_WINDOW_SECONDS": "60"}):
        get_settings.cache_clear()
        with patch(
            "app.services.gemini_service._create_client",
            return_value=FakeGenAIClient(lambda **_kw: SimpleNamespace(text="", parsed=None)),
        ):
            r1 = s.post("/api/v1/ai/ask-teacher", json={"question": "1"})
            r2 = s.post("/api/v1/ai/ask-teacher", json={"question": "2"})
            r3 = s.post("/api/v1/ai/ask-teacher", json={"question": "3"})
            assert r1.status_code == 502
            assert r2.status_code == 502
            assert r3.status_code == 429
            assert "rate limit" in r3.json()["detail"].lower()
    get_settings.cache_clear()


def test_multimodal_image_endpoints_validation_and_isolation():
    png_bytes = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
    jpeg_bytes = b"\xff\xd8\xff\xe0" + b"\x00" * 32
    webp_bytes = b"RIFF\x24\x00\x00\x00WEBP" + b"\x00" * 32

    # 1. Require auth
    unauth_hw = client.post(
        "/api/v1/ai/homework-image",
        files={"image": ("hw.png", png_bytes, "image/png")},
    )
    assert unauth_hw.status_code == 401

    unauth_at = client.post(
        "/api/v1/ai/ask-teacher-image",
        files={"image": ("page.jpg", jpeg_bytes, "image/jpeg")},
    )
    assert unauth_at.status_code == 401

    s1 = _create_verified_session("img_user1@example.com", "Image User One")
    s2 = _create_verified_session("img_user2@example.com", "Image User Two")

    p1 = s1.post(
        "/api/v1/profiles",
        json={
            "name": "Kid Profile",
            "age": 9,
            "category": "Class 1–5",
            "level": "Beginner",
            "preferred_explanation_language": "Hindi",
            "target_language": "English",
            "goals": ["Grammar."],
        },
    ).json()

    # 2. Invalid extension / spoofed content rejected cleanly with 400
    bad_ext = s1.post(
        "/api/v1/ai/homework-image",
        files={"image": ("notes.txt", b"hello world", "text/plain")},
    )
    assert bad_ext.status_code == 400

    spoofed = s1.post(
        "/api/v1/ai/ask-teacher-image",
        files={"image": ("fake.jpg", b"not-a-real-jpeg-file", "image/jpeg")},
    )
    assert spoofed.status_code == 400

    empty_img = s1.post(
        "/api/v1/ai/homework-image",
        files={"image": ("empty.png", b"", "image/png")},
    )
    assert empty_img.status_code == 400

    # 3. Oversized image (> MAX_IMAGE_UPLOAD_BYTES) rejected with 413
    with patch.dict(os.environ, {"MAX_IMAGE_UPLOAD_BYTES": "64"}):
        get_settings.cache_clear()
        oversized = s1.post(
            "/api/v1/ai/homework-image",
            files={"image": ("big.png", png_bytes + b"\x00" * 64, "image/png")},
        )
        assert oversized.status_code == 413
    get_settings.cache_clear()

    # 4. Cross-user profile ownership isolation returns 404
    cross = s2.post(
        "/api/v1/ai/homework-image",
        data={"learner_profile_id": str(p1["id"]), "question": "Solve"},
        files={"image": ("hw.png", png_bytes, "image/png")},
    )
    assert cross.status_code == 404

    # 5. Valid PNG / JPEG / WEBP uploads invoke multimodal client with Part + sanitized context
    def multimodal_handler(*, model, contents, config):
        schema_name = config.response_schema.__name__
        if schema_name == "HomeworkGeminiOutput":
            payload = {
                "tag": "Grammar Exercise",
                "answer": "She goes to school.",
                "why": "Third-person singular uses 'goes'.",
                "steps": ["Identify subject 'She'", "Use 'goes'"],
                "extra_explain": "'She' ke saath 'goes' lagta hai.",
                "examples": ["He goes home.", "She plays cricket."],
                "practice": "Fill in: He ___ (read/reads) a book.",
            }
        else:
            payload = {
                "correct": "This worksheet teaches Present Simple.",
                "script": "",
                "pronunciation": "",
                "hindi": "Yeh worksheet Present Simple Tense dikhati hai.",
                "english": "This page practices simple present tense verbs.",
                "grammar": "Add -s/-es with He/She/It.",
                "examples": [
                    {"main": "She reads daily.", "sub": "Woh roz padhti hai."}
                ],
                "practice": "Write one sentence with 'He'.",
            }
        return SimpleNamespace(text=json.dumps(payload), parsed=None)

    fake_client = FakeGenAIClient(multimodal_handler)
    with patch("app.services.gemini_service._create_client", return_value=fake_client):
        res_hw = s1.post(
            "/api/v1/ai/homework-image",
            data={
                "learner_profile_id": str(p1["id"]),
                "category": "Grammar Exercises",
                "question": "Check question 1",
            },
            files={"image": ("hw.webp", webp_bytes, "image/webp")},
        )
        assert res_hw.status_code == 200
        assert res_hw.json()["learner_context"]["age_group"] == "child (7-12)"

        res_at = s1.post(
            "/api/v1/ai/ask-teacher-image",
            data={
                "learner_profile_id": str(p1["id"]),
                "target_language": "French",
            },
            files={"image": ("book.jpg", jpeg_bytes, "image/jpeg")},
        )
        assert res_at.status_code == 200
        assert res_at.json()["learner_context"]["target_language"] == "French"

    assert len(fake_client.calls) == 2
    for call in fake_client.calls:
        assert isinstance(call["contents"], list)
        assert len(call["contents"]) == 2
        assert getattr(call["contents"][0], "inline_data", None) is not None
        assert "img_user1@example.com" not in call["config"].system_instruction
        assert "Kid Profile" not in call["config"].system_instruction


def test_gemini_failover_error_mapping_and_redacted_logging(caplog):
    s = _create_verified_session("ai_failover@example.com", "Riya Failover")

    # 1. Primary 503 UNAVAILABLE + secondary 504 DEADLINE_EXCEEDED fail over cleanly to healthy fallback
    def failover_handler(*, model, contents, config):
        if model == "gemini-3.5-flash-lite":
            raise genai_errors.ServerError(
                503,
                {
                    "error": {
                        "code": 503,
                        "message": "This model is currently experiencing high demand. key=AIzaSySecret123456789012345678901",
                        "status": "UNAVAILABLE",
                    }
                },
                None,
            )
        if model == "gemini-3.5-flash":
            raise genai_errors.ServerError(
                504,
                {
                    "error": {
                        "code": 504,
                        "message": "Deadline expired before operation could complete.",
                        "status": "DEADLINE_EXCEEDED",
                    }
                },
                None,
            )
        return SimpleNamespace(
            text=json.dumps(
                {
                    "badge": "Great try!",
                    "corrected": "I went to school yesterday.",
                    "script": "",
                    "pronunciation": "",
                    "meaning": "Main kal school gaya tha.",
                    "why": "Use past tense 'went' for yesterday.",
                    "next_prompt": "What did you study yesterday?",
                }
            ),
            parsed=None,
        )

    fake_client = FakeGenAIClient(failover_handler)
    with caplog.at_level("INFO", logger="speakmate.ai"):
        with patch("app.services.gemini_service._create_client", return_value=fake_client):
            res = s.post(
                "/api/v1/ai/speaking-partner",
                json={"message": "I go school yesterday secret_user_phrase", "topic": "Daily Routine"},
            )
            assert res.status_code == 200
            body = res.json()
            assert body["model_used"] == "gemini-3.1-flash-lite"
            assert body["corrected"] == "I went to school yesterday."

    assert [c["model"] for c in fake_client.calls] == [
        "gemini-3.5-flash-lite",
        "gemini-3.5-flash",
        "gemini-3.1-flash-lite",
    ]
    log_text = "\n".join(rec.getMessage() for rec in caplog.records)
    assert "code=503 status=UNAVAILABLE" in log_text
    assert "code=504 status=DEADLINE_EXCEEDED" in log_text
    assert "AIzaSySecret123456789012345678901" not in log_text
    assert "secret_user_phrase" not in log_text

    # 2. All models returning 503 UNAVAILABLE maps cleanly to HTTP 503 (not 502)
    def all_503_handler(**_kwargs):
        raise genai_errors.ServerError(
            503,
            {"error": {"code": 503, "message": "High demand.", "status": "UNAVAILABLE"}},
            None,
        )

    with patch("app.services.gemini_service._create_client", return_value=FakeGenAIClient(all_503_handler)):
        res_503 = s.post("/api/v1/ai/speaking-partner", json={"message": "Hello", "topic": "Greeting"})
        assert res_503.status_code == 503
        assert "high demand" in res_503.json()["detail"].lower()

    # 3. All models returning 504 DEADLINE_EXCEEDED maps cleanly to HTTP 504
    def all_504_handler(**_kwargs):
        raise genai_errors.ServerError(
            504,
            {"error": {"code": 504, "message": "Deadline expired.", "status": "DEADLINE_EXCEEDED"}},
            None,
        )

    with patch("app.services.gemini_service._create_client", return_value=FakeGenAIClient(all_504_handler)):
        res_504 = s.post("/api/v1/ai/speaking-partner", json={"message": "Hello", "topic": "Greeting"})
        assert res_504.status_code == 504

    # 4. 400 INVALID_ARGUMENT fails fast on primary without cycling fallbacks
    bad_arg_client = FakeGenAIClient(
        lambda **_kw: (_ for _ in ()).throw(
            genai_errors.ClientError(
                400,
                {"error": {"code": 400, "message": "Bad input", "status": "INVALID_ARGUMENT"}},
                None,
            )
        )
    )
    with patch("app.services.gemini_service._create_client", return_value=bad_arg_client):
        res_400 = s.post("/api/v1/ai/speaking-partner", json={"message": "Hello", "topic": "Greeting"})
        assert res_400.status_code == 400
    assert len(bad_arg_client.calls) == 1


def test_gemini_diagnostic_health_endpoint():
    unauth = client.get("/api/v1/ai/health")
    assert unauth.status_code == 401

    s = _create_verified_session("ai_diag@example.com")

    # Unconfigured API key reports cleanly without raising 500
    with patch.dict(os.environ, {"GEMINI_API_KEY": ""}):
        get_settings.cache_clear()
        res_unconf = s.get("/api/v1/ai/health")
        assert res_unconf.status_code == 200
        assert res_unconf.json()["status"] == "unconfigured"
        assert res_unconf.json()["configured"] is False
    get_settings.cache_clear()

    # Degraded probe (primary 503, fallback succeeds)
    def diag_handler(*, model, contents, config):
        if model == "gemini-3.5-flash-lite":
            raise genai_errors.ServerError(
                503,
                {"error": {"code": 503, "message": "High demand", "status": "UNAVAILABLE"}},
                None,
            )
        return SimpleNamespace(text='{"ok": true}', parsed=None)

    with patch("app.services.gemini_service._create_client", return_value=FakeGenAIClient(diag_handler)):
        res_diag = s.get("/api/v1/ai/health")
        assert res_diag.status_code == 200
        data = res_diag.json()
        assert data["status"] == "degraded"
        assert data["configured"] is True
        assert data["active_model"] == "gemini-3.5-flash"
        assert len(data["probe_results"]) == 2
        assert data["probe_results"][0]["status"] == "unavailable"
        assert data["probe_results"][1]["status"] == "ok"

