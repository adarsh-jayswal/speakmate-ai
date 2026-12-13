from datetime import date, datetime, timedelta, timezone
import json
import os
import tempfile
from types import SimpleNamespace
from unittest.mock import patch

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine, inspect
from sqlalchemy.orm import sessionmaker

_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"
os.environ["SECRET_KEY"] = "test-secret-key-for-milestone-71-suite-2026"
os.environ["GEMINI_API_KEY"] = "test-fake-gemini-key-only-for-mocking"

import app.models  # noqa: E402, F401
from app.core.config import get_settings  # noqa: E402
from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models.learner_profile import LearnerProfile  # noqa: E402
from app.models.progress import DailyActivity  # noqa: E402
from app.models.user import RevokedToken  # noqa: E402
from app.services.auth_service import cleanup_expired_revoked_tokens  # noqa: E402
from app.services.email_service import dev_email_outbox  # noqa: E402
from app.services.gemini_service import ai_rate_limiter  # noqa: E402
from app.services.progress_service import recompute_learner_streak  # noqa: E402
from app.services.rate_limiter import auth_rate_limiter  # noqa: E402
from scripts.migrate_sqlite_to_postgres import migrate_database  # noqa: E402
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


client = TestClient(app)


def _register_verify_login(email: str, full_name: str = "Milestone Tester", password: str = "Password123!"):
    return register_verify_and_login(app, email=email, full_name=full_name, password=password)


def test_alembic_migrations_and_sqlite_copy_safety():
    mig_db_a = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
    mig_db_b = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
    mig_db_a.close()
    mig_db_b.close()
    url_a = f"sqlite:///{mig_db_a.name}"
    url_b = f"sqlite:///{mig_db_b.name}"

    try:
        cfg_a = Config("alembic.ini")
        cfg_a.set_main_option("sqlalchemy.url", url_a)

        # Upgrade fresh DB only to 0001 baseline, insert pre-migration rows, then upgrade to 0002
        command.upgrade(cfg_a, "0001_initial_schema")
        eng_a = create_engine(url_a)
        with eng_a.begin() as conn:
            conn.exec_driver_sql(
                "INSERT INTO users (id, full_name, email, password_hash, is_active, created_at, updated_at) "
                "VALUES (1, 'Parent User', 'parent@example.com', 'hash', 1, '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z')"
            )
            conn.exec_driver_sql(
                "INSERT INTO learner_profiles (id, user_id, name, age, category, level, preferred_explanation_language, target_language, goals_json, is_active, streak_days, created_at, updated_at) "
                "VALUES (1, 1, 'Anu Kid', 8, 'Class 1–5', 'Beginner', 'Hindi', 'English', '[]', 1, 2, '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z'), "
                "(2, 1, 'Adult Learner', 24, 'Working Professional', 'Intermediate', 'English', 'English', '[]', 0, 1, '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z')"
            )

        command.upgrade(cfg_a, "head")
        cols = {c["name"] for c in inspect(eng_a).get_columns("learner_profiles")}
        assert "kid_safe_mode" in cols

        with eng_a.connect() as conn:
            rows = conn.exec_driver_sql(
                "SELECT id, kid_safe_mode FROM learner_profiles ORDER BY id"
            ).fetchall()
            assert rows == [(1, 1), (2, 0)]

        # Prepare target DB B at head and copy safely via migration helper
        cfg_b = Config("alembic.ini")
        cfg_b.set_main_option("sqlalchemy.url", url_b)
        command.upgrade(cfg_b, "head")

        copied = migrate_database(url_a, url_b)
        assert copied["users"] == 1
        assert copied["learner_profiles"] == 2

        # Re-running against non-empty target must abort safely rather than overwriting data
        with pytest.raises(RuntimeError, match="not empty"):
            migrate_database(url_a, url_b)

        eng_a.dispose()
    finally:
        for path in (mig_db_a.name, mig_db_b.name):
            if os.path.exists(path):
                try:
                    os.remove(path)
                except PermissionError:
                    pass


def test_consecutive_multiday_streak_and_missed_day_reset():
    s = _register_verify_login("streak_tester@example.com", "Streak Tester")
    prof = s.post(
        "/api/v1/profiles",
        json={"name": "Streak Kid", "category": "College Student"},
    ).json()

    utc_today = datetime.now(timezone.utc).date()
    yesterday = utc_today - timedelta(days=1)
    two_days_ago = utc_today - timedelta(days=2)
    five_days_ago = utc_today - timedelta(days=5)

    with TestingSessionLocal() as db:
        p = db.query(LearnerProfile).filter(LearnerProfile.id == prof["id"]).first()
        # 3 consecutive days ending yesterday -> streak should still be 3 today
        db.add_all([
            DailyActivity(learner_profile_id=p.id, activity_date=two_days_ago - timedelta(days=1), minutes_practiced=5),
            DailyActivity(learner_profile_id=p.id, activity_date=two_days_ago, minutes_practiced=10),
            DailyActivity(learner_profile_id=p.id, activity_date=yesterday, minutes_practiced=12),
        ])
        db.commit()
        assert recompute_learner_streak(db, p, reference_date=utc_today) == 3

        # Practice today extends streak to 4
        db.add(DailyActivity(learner_profile_id=p.id, activity_date=utc_today, minutes_practiced=8))
        db.commit()
        assert recompute_learner_streak(db, p, reference_date=utc_today) == 4

        # If all activities were >= 2 days old (missed yesterday & today), streak resets to 0
        db.query(DailyActivity).filter(DailyActivity.learner_profile_id == p.id).delete()
        db.add(DailyActivity(learner_profile_id=p.id, activity_date=five_days_ago, minutes_practiced=15))
        db.commit()
        assert recompute_learner_streak(db, p, reference_date=utc_today) == 0
        db.commit()

    # Timezone boundary check: yesterday client_date accepted safely, -10 day rejected to utc_today
    res_tz = s.post(
        "/api/v1/progress/lessons",
        json={
            "learner_profile_id": prof["id"],
            "language": "English",
            "module_key": "learn-from-zero",
            "lesson_key": "tz-lesson-1",
            "lesson_title": "TZ Boundary Lesson",
            "client_date": str(yesterday),
        },
    )
    assert res_tz.status_code == 201
    summary = s.get(f"/api/v1/progress/{prof['id']}?client_date={utc_today}").json()
    assert summary["streak_days"] == 1


def test_expired_revoked_token_cleanup():
    now = datetime.now(timezone.utc)
    with TestingSessionLocal() as db:
        db.add(RevokedToken(jti="expired-jti-1", expires_at=now - timedelta(hours=2)))
        db.add(RevokedToken(jti="active-jti-1", expires_at=now + timedelta(hours=2)))
        db.commit()

        deleted = cleanup_expired_revoked_tokens(db, now=now)
        assert deleted >= 1
        remaining = {r.jti for r in db.query(RevokedToken).all()}
        assert "expired-jti-1" not in remaining
        assert "active-jti-1" in remaining


def test_kid_safe_guardrails_data_export_and_account_deletion():
    s1 = _register_verify_login("family_parent@example.com", "Parent Account")
    s2 = _register_verify_login("other_user@example.com", "Other Account")

    # Child profile without age required -> automatically enables kid_safe_mode=True
    child_prof = s1.post(
        "/api/v1/profiles",
        json={
            "name": "Young Learner",
            "category": "Class 1–5",
            "level": "Complete Beginner",
            "preferred_explanation_language": "Hindi",
            "target_language": "English",
        },
    ).json()
    assert child_prof["kid_safe_mode"] is True
    assert child_prof["age"] is None

    # Save progress for exported data verification
    s1.post(
        "/api/v1/progress/lessons",
        json={
            "learner_profile_id": child_prof["id"],
            "language": "English",
            "module_key": "learn-from-zero",
            "lesson_key": "cat-abcd",
            "lesson_title": "ABCD & Alphabet",
        },
    )

    # AI call injects KID-SAFE CONTENT GUARDRAIL when kid_safe_mode is True
    captured_prompts = []

    class CapturingFakeClient:
        def __init__(self):
            self.models = self

        def generate_content(self, *, model, contents, config):
            captured_prompts.append(config.system_instruction)
            return SimpleNamespace(
                text=json.dumps({
                    "correct": "A is for Apple.",
                    "script": "",
                    "pronunciation": "",
                    "hindi": "A se Apple hota hai.",
                    "english": "A starts the alphabet.",
                    "grammar": "Simple noun usage.",
                    "examples": [{"main": "Apple is sweet.", "sub": "सेब मीठा है।"}],
                    "practice": "Say A for Apple.",
                }),
                parsed=None,
            )

    with patch("app.services.gemini_service._create_client", return_value=CapturingFakeClient()):
        ai_res = s1.post(
            "/api/v1/ai/ask-teacher",
            json={"question": "Teach me letter A", "learner_profile_id": child_prof["id"]},
        )
        assert ai_res.status_code == 200
        assert ai_res.json()["learner_context"]["kid_safe_mode"] is True
        assert "KID-SAFE CONTENT GUARDRAIL" in captured_prompts[0]

    # Toggle kid_safe_mode off via PATCH
    patched = s1.patch(
        f"/api/v1/profiles/{child_prof['id']}",
        json={"kid_safe_mode": False},
    )
    assert patched.status_code == 200
    assert patched.json()["kid_safe_mode"] is False

    # Export data: includes user's profiles/progress, excludes password_hash and other user's data
    exp = s1.get("/api/v1/auth/export")
    assert exp.status_code == 200
    exp_data = exp.json()
    assert exp_data["account"]["email"] == "family_parent@example.com"
    assert "password_hash" not in exp_data["account"]
    assert len(exp_data["learner_profiles"]) == 1
    assert len(exp_data["learner_profiles"][0]["lessons"]) == 1

    # Other user's export is isolated (empty profiles)
    exp2 = s2.get("/api/v1/auth/export").json()
    assert exp2["learner_profiles"] == []

    # Account deletion requires correct password
    bad_del = s1.delete("/api/v1/auth/me", json={"password": "WrongPassword"})
    assert bad_del.status_code == 401

    ok_del = s1.delete("/api/v1/auth/me", json={"password": "Password123!"})
    assert ok_del.status_code == 200

    # Session is invalidated and user row + child profile are deleted
    assert s1.get("/api/v1/auth/me").status_code == 401
    with TestingSessionLocal() as db:
        assert db.query(LearnerProfile).filter(LearnerProfile.id == child_prof["id"]).first() is None
