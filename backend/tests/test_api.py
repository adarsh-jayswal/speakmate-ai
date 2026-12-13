import os
import tempfile

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect
from sqlalchemy.orm import sessionmaker

# Configure a temporary SQLite database before importing app modules
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"
os.environ["SECRET_KEY"] = "test-secret-key-for-pytest-suite-only-2026"

import app.models  # noqa: E402, F401
from app.core.config import get_settings  # noqa: E402
from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.services.email_service import dev_email_outbox  # noqa: E402
from app.services.rate_limiter import auth_rate_limiter  # noqa: E402
from tests.auth_helpers import extract_token_from_outbox  # noqa: E402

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
    auth_rate_limiter.reset()
    dev_email_outbox.clear()
    get_settings.cache_clear()


client = TestClient(app)


def test_health_and_swagger_docs():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    docs = client.get("/docs")
    assert docs.status_code == 200

    openapi = client.get("/openapi.json")
    assert openapi.status_code == 200
    assert "/api/v1/auth/register" in openapi.json()["paths"]


def test_database_tables_created():
    inspector = inspect(test_engine)
    tables = set(inspector.get_table_names())
    expected = {
        "users",
        "revoked_tokens",
        "email_verification_tokens",
        "password_reset_tokens",
        "learner_profiles",
        "learning_progress",
        "daily_activities",
        "quiz_results",
    }
    assert expected.issubset(tables)


def test_auth_profiles_and_progress_flow():
    anon = TestClient(app)
    session_client = TestClient(app)

    # 1. Register user (receives HttpOnly session cookie + verification email in dev outbox)
    reg_res = session_client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Aarav Sharma",
            "email": "aarav@example.com",
            "password": "Password123",
        },
    )
    assert reg_res.status_code == 201
    reg_payload = reg_res.json()
    user_data = reg_payload["user"]
    assert user_data["email"] == "aarav@example.com"
    assert user_data["email_verified"] is False
    assert "access_token" not in reg_payload
    assert "password" not in user_data
    assert "password_hash" not in user_data

    # Duplicate email returns 409 (using fresh unauthenticated client so CSRF not required)
    dup_res = anon.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Aarav Duplicate",
            "email": "aarav@example.com",
            "password": "Password123",
        },
    )
    assert dup_res.status_code == 409

    # Verify email via real verification token
    raw_verify_token = extract_token_from_outbox("aarav@example.com", "email_verification")
    verify_res = session_client.post(
        "/api/v1/auth/verify-email",
        headers={"X-CSRF-Token": reg_payload["csrf_token"]},
        json={"token": raw_verify_token},
    )
    assert verify_res.status_code == 200
    assert verify_res.json()["user"]["email_verified"] is True

    # 2. Wrong password returns 401
    bad_login = anon.post(
        "/api/v1/auth/login",
        json={"email": "aarav@example.com", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401

    # 3. Valid login sets HttpOnly session cookie + CSRF token
    login_client = TestClient(app)
    login_res = login_client.post(
        "/api/v1/auth/login",
        json={"email": "aarav@example.com", "password": "Password123"},
    )
    assert login_res.status_code == 200
    login_data = login_res.json()
    assert login_data["token_type"] == "cookie"
    assert "access_token" not in login_data
    assert "password_hash" not in login_data["user"]
    assert "speakmate_session" in login_res.cookies
    csrf_headers = {"X-CSRF-Token": login_data["csrf_token"]}

    # 4. Protected route without session cookie -> 401
    unauth = anon.get("/api/v1/auth/me")
    assert unauth.status_code == 401

    # 5. Get current user
    me_res = login_client.get("/api/v1/auth/me")
    assert me_res.status_code == 200
    assert me_res.json()["user"]["full_name"] == "Aarav Sharma"

    # 6. Create 2 learner profiles (first becomes active automatically)
    p1_res = login_client.post(
        "/api/v1/profiles",
        headers=csrf_headers,
        json={
            "name": "Aarav Sharma",
            "age": 20,
            "category": "College Student",
            "level": "Basic Understanding",
            "preferred_explanation_language": "Both Hindi + English",
            "target_language": "English",
            "goals": ["Speaking English confidently.", "Interview preparation."],
        },
    )
    assert p1_res.status_code == 201
    p1 = p1_res.json()
    assert p1["is_active"] is True

    p2_res = login_client.post(
        "/api/v1/profiles",
        headers=csrf_headers,
        json={
            "name": "Ananya (Anu)",
            "age": 8,
            "category": "Class 1–5",
            "level": "Beginner",
            "preferred_explanation_language": "Both Hindi + English",
            "target_language": "English",
            "goals": ["Vocabulary."],
        },
    )
    assert p2_res.status_code == 201
    p2 = p2_res.json()
    assert p2["is_active"] is False

    # List profiles
    list_res = login_client.get("/api/v1/profiles")
    assert list_res.status_code == 200
    assert len(list_res.json()) == 2

    # Update profile 2
    upd_res = login_client.patch(
        f"/api/v1/profiles/{p2['id']}",
        headers=csrf_headers,
        json={"level": "Intermediate", "target_language": "Japanese"},
    )
    assert upd_res.status_code == 200
    assert upd_res.json()["level"] == "Intermediate"
    assert upd_res.json()["target_language"] == "Japanese"

    # Switch active profile to p2
    act_res = login_client.post(f"/api/v1/profiles/{p2['id']}/activate", headers=csrf_headers)
    assert act_res.status_code == 200
    assert act_res.json()["active_profile"]["id"] == p2["id"]
    assert act_res.json()["active_profile"]["is_active"] is True

    # Verify p1 is no longer active
    p1_check = login_client.get(f"/api/v1/profiles/{p1['id']}")
    assert p1_check.json()["is_active"] is False

    # 7. Save lesson completion, quiz result, and daily activity for p2
    lesson_res = login_client.post(
        "/api/v1/progress/lessons",
        headers=csrf_headers,
        json={
            "learner_profile_id": p2["id"],
            "language": "English",
            "module_key": "learn-from-zero",
            "lesson_key": "cat-fruits",
            "lesson_title": "Fruits & Vegetables",
            "progress_percent": 100,
            "completed": True,
            "minutes_spent": 10,
        },
    )
    assert lesson_res.status_code == 201
    assert lesson_res.json()["completed"] is True

    quiz_res = login_client.post(
        "/api/v1/progress/quizzes",
        headers=csrf_headers,
        json={
            "learner_profile_id": p2["id"],
            "language": "English",
            "quiz_type": "grammar-quiz",
            "topic": "Present Tense",
            "score": 4,
            "total_questions": 5,
        },
    )
    assert quiz_res.status_code == 201
    assert quiz_res.json()["accuracy_percent"] == 80.0

    daily_res = login_client.post(
        "/api/v1/progress/daily-activity",
        headers=csrf_headers,
        json={
            "learner_profile_id": p2["id"],
            "minutes_practiced": 8,
            "lessons_completed": 0,
            "words_learned": 6,
            "quizzes_taken": 0,
        },
    )
    assert daily_res.status_code == 200
    assert daily_res.json()["minutes_practiced"] == 20  # 10 + 2 + 8

    summary_res = login_client.get(f"/api/v1/progress/{p2['id']}")
    assert summary_res.status_code == 200
    summary = summary_res.json()
    assert summary["total_lessons_completed"] == 1
    assert summary["total_quizzes_taken"] == 1
    assert summary["average_quiz_accuracy"] == 80.0
    assert summary["total_minutes_practiced"] == 20
    assert summary["total_words_learned"] == 11

    # Delete profile p1
    del_res = login_client.delete(f"/api/v1/profiles/{p1['id']}", headers=csrf_headers)
    assert del_res.status_code == 200

    # 8. Logout invalidates session cookie & revokes jti even if old cookie replayed
    old_cookie = login_client.cookies.get("speakmate_session")
    logout_res = login_client.post("/api/v1/auth/logout", headers=csrf_headers)
    assert logout_res.status_code == 200

    me_after_logout = login_client.get("/api/v1/auth/me")
    assert me_after_logout.status_code == 401

    replay = TestClient(app)
    replay.cookies.set("speakmate_session", old_cookie)
    assert replay.get("/api/v1/auth/me").status_code == 401
