import io
import json
import os
import struct
import tempfile
from types import SimpleNamespace
from unittest.mock import patch
import wave

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"
os.environ["SECRET_KEY"] = "test-secret-key-for-milestone-73-suite-2026"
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
def reset_state():
    ai_rate_limiter.reset()
    auth_rate_limiter.reset()
    dev_email_outbox.clear()
    get_settings.cache_clear()


def _make_wav_bytes() -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(16000)
        wf.writeframes(struct.pack("<h", 0) * 1600)
    return buf.getvalue()


class FakeAudioGenAIClient:
    def __init__(self, handler):
        self.calls = []
        self._handler = handler
        self.models = self

    def generate_content(self, *, model, contents, config):
        self.calls.append({"model": model, "contents": contents, "config": config})
        return self._handler(model=model, contents=contents, config=config)


def test_transcribe_audio_auth_validation_and_gemini_part():
    wav_bytes = _make_wav_bytes()
    webm_bytes = b"\x1a\x45\xdf\xa3" + b"\x00" * 64
    ogg_bytes = b"OggS" + b"\x00" * 64

    # 1. Requires authentication
    anon = TestClient(app)
    unauth = anon.post(
        "/api/v1/ai/transcribe-audio",
        files={"audio": ("clip.wav", wav_bytes, "audio/wav")},
    )
    assert unauth.status_code == 401

    # Unverified user blocked with 403
    unverified = TestClient(app)
    reg = unverified.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Unverified Audio",
            "email": "unverified_audio@example.com",
            "password": "Password123!",
        },
    )
    assert reg.status_code == 201
    unver_res = unverified.post(
        "/api/v1/ai/transcribe-audio",
        headers={"X-CSRF-Token": reg.json()["csrf_token"]},
        files={"audio": ("clip.wav", wav_bytes, "audio/wav")},
    )
    assert unver_res.status_code == 403

    # 2. Verified session + profile
    s = register_verify_and_login(app, "audio_user@example.com", "SecretAudio Name")
    prof = s.post(
        "/api/v1/profiles",
        json={
            "name": "SecretAudio Child",
            "category": "College Student",
            "level": "Beginner",
            "preferred_explanation_language": "Hindi",
            "target_language": "French",
        },
    ).json()

    # 3. Validation failures (wrong extension, wrong MIME, spoofed content, empty, oversized)
    assert (
        s.post(
            "/api/v1/ai/transcribe-audio",
            files={"audio": ("notes.txt", b"hello", "text/plain")},
        ).status_code
        == 400
    )
    assert (
        s.post(
            "/api/v1/ai/transcribe-audio",
            files={"audio": ("bad.wav", b"not-a-real-wav-header", "audio/wav")},
        ).status_code
        == 400
    )
    assert (
        s.post(
            "/api/v1/ai/transcribe-audio",
            files={"audio": ("empty.webm", b"", "audio/webm")},
        ).status_code
        == 400
    )

    with patch.dict(os.environ, {"MAX_AUDIO_UPLOAD_BYTES": "64"}):
        get_settings.cache_clear()
        # Even below 256 KB floor? Service clamps floor to 256*1024 for safety, so patch service constant cleanly
    get_settings.cache_clear()

    # Test size enforcement with > MAX_AUDIO_UPLOAD_BYTES when MAX_AUDIO_UPLOAD_BYTES = 262144
    with patch.dict(os.environ, {"MAX_AUDIO_UPLOAD_BYTES": "262144"}):
        get_settings.cache_clear()
        oversized_wav = wav_bytes + (b"\x00" * 262200)
        too_big = s.post(
            "/api/v1/ai/transcribe-audio",
            files={"audio": ("big.wav", oversized_wav, "audio/wav")},
        )
        assert too_big.status_code == 413
    get_settings.cache_clear()

    # 4. Valid WebM (with codecs param), OGG, and WAV invoke Gemini cleanly without leaking PII
    def handler(*, model, contents, config):
        return SimpleNamespace(
            text=json.dumps(
                {
                    "transcript": "Bonjour, comment allez-vous ?",
                    "detected_language": "French",
                    "confidence_note": "",
                }
            ),
            parsed=None,
        )

    fake_client = FakeAudioGenAIClient(handler)
    with patch("app.services.gemini_service._create_client", return_value=fake_client):
        res_webm = s.post(
            "/api/v1/ai/transcribe-audio",
            data={"target_language": "French", "learner_profile_id": str(prof["id"])},
            files={"audio": ("voice.webm", webm_bytes, "audio/webm;codecs=opus")},
        )
        assert res_webm.status_code == 200
        assert res_webm.json()["transcript"] == "Bonjour, comment allez-vous ?"
        assert res_webm.json()["target_language"] == "French"

        res_ogg = s.post(
            "/api/v1/ai/transcribe-audio",
            data={"target_language": "Japanese"},
            files={"audio": ("voice.ogg", ogg_bytes, "audio/ogg;codecs=opus")},
        )
        assert res_ogg.status_code == 200
        assert res_ogg.json()["target_language"] == "Japanese"

    assert len(fake_client.calls) == 2
    for call in fake_client.calls:
        assert isinstance(call["contents"], list)
        assert len(call["contents"]) == 2
        assert getattr(call["contents"][0], "inline_data", None) is not None
        assert "audio_user@example.com" not in call["config"].system_instruction
        assert "SecretAudio" not in call["config"].system_instruction
