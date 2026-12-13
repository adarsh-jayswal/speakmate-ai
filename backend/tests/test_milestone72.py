from collections import defaultdict
from datetime import datetime, timedelta, timezone
import os
import tempfile
import time
from unittest.mock import patch

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"
os.environ["SECRET_KEY"] = "test-secret-key-for-milestone-72-suite-2026"

import app.models  # noqa: E402, F401
from app.core.config import Settings, get_settings, validate_runtime_settings  # noqa: E402
from app.core.security import hash_one_time_token  # noqa: E402
from app.database import Base, get_db  # noqa: E402
from app.main import app, create_app  # noqa: E402
from app.models.user import EmailVerificationToken, PasswordResetToken, User  # noqa: E402
from app.services.email_service import dev_email_outbox  # noqa: E402
from app.services.gemini_service import ai_rate_limiter  # noqa: E402
from app.services.rate_limiter import DistributedRateLimiter, auth_rate_limiter  # noqa: E402
from tests.auth_helpers import extract_token_from_outbox, register_verify_and_login  # noqa: E402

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
    ai_rate_limiter.reset()
    dev_email_outbox.clear()
    get_settings.cache_clear()


class FakeRedisPipeline:
    """Minimal transactional pipeline simulation of Redis sorted-set commands."""

    def __init__(self, store: dict) -> None:
        self._store = store
        self._ops = []

    def zremrangebyscore(self, key: str, min_score: float, max_score: float):
        self._ops.append(("zrem", key, float(min_score), float(max_score)))
        return self

    def zcard(self, key: str):
        self._ops.append(("zcard", key))
        return self

    def zrange(self, key: str, start: int, stop: int, withscores: bool = False):
        self._ops.append(("zrange", key, start, stop, withscores))
        return self

    def zadd(self, key: str, mapping: dict):
        self._ops.append(("zadd", key, mapping))
        return self

    def expire(self, key: str, seconds: int):
        self._ops.append(("expire", key, seconds))
        return self

    def execute(self):
        results = []
        for op in self._ops:
            kind = op[0]
            if kind == "zrem":
                _, key, lo, hi = op
                zset = self._store[key]
                before = len(zset)
                for member in [m for m, score in list(zset.items()) if lo <= score <= hi]:
                    del zset[member]
                results.append(before - len(zset))
            elif kind == "zcard":
                _, key = op
                results.append(len(self._store[key]))
            elif kind == "zrange":
                _, key, start, stop, withscores = op
                items = sorted(self._store[key].items(), key=lambda kv: kv[1])
                sliced = items[start : None if stop == -1 else stop + 1]
                results.append(sliced if withscores else [m for m, _ in sliced])
            elif kind == "zadd":
                _, key, mapping = op
                for m, score in mapping.items():
                    self._store[key][m] = float(score)
                results.append(len(mapping))
            elif kind == "expire":
                results.append(True)
        self._ops.clear()
        return results


class FakeRedisClient:
    def __init__(self) -> None:
        self.zsets = defaultdict(dict)

    def pipeline(self, transaction: bool = True):
        return FakeRedisPipeline(self.zsets)


def test_production_secret_and_env_validation():
    # Reject missing/default/weak SECRET_KEY in production
    weak_settings = Settings(
        ENVIRONMENT="production",
        SECRET_KEY="dev-secret-key-please-override-via-env",
        CORS_ORIGINS="https://app.speakmate.example",
    )
    with pytest.raises(ValueError, match="SECRET_KEY"):
        validate_runtime_settings(weak_settings)

    short_settings = Settings(
        ENVIRONMENT="production",
        SECRET_KEY="too-short-secret",
        CORS_ORIGINS="https://app.speakmate.example",
    )
    with pytest.raises(ValueError, match="SECRET_KEY"):
        validate_runtime_settings(short_settings)

    # Reject wildcard CORS_ORIGINS in production
    wildcard_cors = Settings(
        ENVIRONMENT="production",
        SECRET_KEY="A9!xK2#pQ8$mL4^zW7&nR1*vB5@cY3+dF6",
        CORS_ORIGINS="*",
    )
    with pytest.raises(ValueError, match="CORS_ORIGINS"):
        validate_runtime_settings(wildcard_cors)

    # Valid production config passes and disables dev outbox unconditionally
    strong_prod = Settings(
        ENVIRONMENT="production",
        SECRET_KEY="A9!xK2#pQ8$mL4^zW7&nR1*vB5@cY3+dF6",
        CORS_ORIGINS="https://app.speakmate.example",
        DEV_OUTBOX_ENABLED=True,
    )
    validate_runtime_settings(strong_prod)
    assert strong_prod.cookie_secure is True
    assert strong_prod.dev_outbox_active is False

    # Dev outbox endpoint returns 404 when ENVIRONMENT=production
    with patch.dict(
        os.environ,
        {
            "ENVIRONMENT": "production",
            "SECRET_KEY": "A9!xK2#pQ8$mL4^zW7&nR1*vB5@cY3+dF6",
            "CORS_ORIGINS": "https://app.speakmate.example",
        },
    ):
        get_settings.cache_clear()
        prod_app = create_app()
        prod_client = TestClient(prod_app)
        res = prod_client.get("/api/v1/auth/dev-outbox")
        assert res.status_code == 404
    get_settings.cache_clear()


def test_cookie_security_attributes_and_csrf_protection():
    # Inspect Set-Cookie header attributes explicitly in production and local modes
    tc = TestClient(app)
    reg = tc.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Cookie Inspector",
            "email": "cookie_check@example.com",
            "password": "Password123!",
        },
    )
    assert reg.status_code == 201
    assert "access_token" not in reg.json()
    raw_set_cookies = reg.headers.get_list("set-cookie")
    session_cookie_hdr = next(h for h in raw_set_cookies if h.startswith("speakmate_session="))
    assert "httponly" in session_cookie_hdr.lower()
    assert "samesite=lax" in session_cookie_hdr.lower()

    raw_verify_token = extract_token_from_outbox("cookie_check@example.com", "email_verification")
    csrf = reg.json()["csrf_token"]

    # Missing CSRF header on cookie-authenticated write -> 403 Forbidden
    no_csrf = tc.post("/api/v1/auth/verify-email", json={"token": raw_verify_token})
    assert no_csrf.status_code == 403

    # Mismatched CSRF header -> 403 Forbidden
    bad_csrf = tc.post(
        "/api/v1/auth/verify-email",
        headers={"X-CSRF-Token": "wrong-csrf-token"},
        json={"token": raw_verify_token},
    )
    assert bad_csrf.status_code == 403

    # Disallowed Origin header -> 403 Forbidden
    bad_origin = tc.post(
        "/api/v1/auth/verify-email",
        headers={"X-CSRF-Token": csrf, "Origin": "https://evil.example.com"},
        json={"token": raw_verify_token},
    )
    assert bad_origin.status_code == 403

    # Valid Origin + valid CSRF succeeds
    ok_verify = tc.post(
        "/api/v1/auth/verify-email",
        headers={"X-CSRF-Token": csrf, "Origin": "http://localhost:5173"},
        json={"token": raw_verify_token},
    )
    assert ok_verify.status_code == 200

    # Logout without CSRF rejected; with CSRF clears cookie & invalidates session
    assert tc.post("/api/v1/auth/logout").status_code == 403
    ok_logout = tc.post("/api/v1/auth/logout", headers={"X-CSRF-Token": ok_verify.json()["csrf_token"]})
    assert ok_logout.status_code == 200
    assert tc.get("/api/v1/auth/me").status_code == 401


def test_email_verification_gating_expiry_and_single_use():
    tc = TestClient(app)
    reg = tc.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Verify Flow",
            "email": "verify_flow@example.com",
            "password": "Password123!",
        },
    )
    assert reg.status_code == 201
    assert reg.json()["user"]["email_verified"] is False
    csrf = reg.json()["csrf_token"]

    # Token is hashed in DB (raw token never stored in plaintext and never returned in JSON)
    raw_token_1 = extract_token_from_outbox("verify_flow@example.com", "email_verification")
    assert raw_token_1 not in reg.text
    with TestingSessionLocal() as db:
        rows = db.query(EmailVerificationToken).all()
        assert any(r.token_hash == hash_one_time_token(raw_token_1) for r in rows)
        assert all(r.token_hash != raw_token_1 for r in rows)

    # Unverified user cannot access protected learning/profile/progress/export endpoints (403)
    assert tc.get("/api/v1/profiles").status_code == 403
    assert tc.post("/api/v1/profiles", headers={"X-CSRF-Token": csrf}, json={"name": "Kid"}).status_code == 403
    assert tc.get("/api/v1/auth/export").status_code == 403

    # Expired token fails cleanly
    with TestingSessionLocal() as db:
        row = db.query(EmailVerificationToken).filter(
            EmailVerificationToken.token_hash == hash_one_time_token(raw_token_1)
        ).first()
        row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=5)
        db.commit()

    exp_res = tc.post(
        "/api/v1/auth/verify-email",
        headers={"X-CSRF-Token": csrf},
        json={"token": raw_token_1},
    )
    assert exp_res.status_code == 400

    # Resend verification produces a fresh token; verifying unlocks protected routes
    resend = tc.post("/api/v1/auth/resend-verification", headers={"X-CSRF-Token": csrf})
    assert resend.status_code == 200
    assert "token" not in resend.text.lower() or "sent" in resend.json()["message"].lower()
    raw_token_2 = extract_token_from_outbox("verify_flow@example.com", "email_verification")
    assert raw_token_2 != raw_token_1

    ok_ver = tc.post(
        "/api/v1/auth/verify-email",
        headers={"X-CSRF-Token": csrf},
        json={"token": raw_token_2},
    )
    assert ok_ver.status_code == 200
    assert ok_ver.json()["user"]["email_verified"] is True

    # Single-use enforcement: reusing raw_token_2 fails with 400
    reuse = tc.post(
        "/api/v1/auth/verify-email",
        headers={"X-CSRF-Token": ok_ver.json()["csrf_token"]},
        json={"token": raw_token_2},
    )
    assert reuse.status_code == 400

    # Protected routes now work (200 / 201)
    assert tc.get("/api/v1/profiles").status_code == 200
    assert tc.get("/api/v1/auth/export").status_code == 200


def test_password_reset_anti_enumeration_expiry_single_use_and_session_invalidation():
    # Setup verified user and two independent logged-in sessions
    s1 = register_verify_and_login(app, "reset_user@example.com", "Reset Tester", "OldPass123!")
    tc2 = TestClient(app)
    login2 = tc2.post(
        "/api/v1/auth/login",
        json={"email": "reset_user@example.com", "password": "OldPass123!"},
    )
    assert login2.status_code == 200
    assert s1.get("/api/v1/auth/me").status_code == 200
    assert tc2.get("/api/v1/auth/me").status_code == 200

    # Anti-enumeration: identical 200 response for existing & non-existent email
    anon = TestClient(app)
    fp_missing = anon.post("/api/v1/auth/forgot-password", json={"email": "nobody@example.com"})
    fp_real = anon.post("/api/v1/auth/forgot-password", json={"email": "reset_user@example.com"})
    assert fp_missing.status_code == 200
    assert fp_real.status_code == 200
    assert fp_missing.json()["message"] == fp_real.json()["message"]

    reset_token_1 = extract_token_from_outbox("reset_user@example.com", "password_reset")
    assert reset_token_1 not in fp_real.text

    # Stored hashed in DB, not raw
    with TestingSessionLocal() as db:
        row = db.query(PasswordResetToken).filter(
            PasswordResetToken.token_hash == hash_one_time_token(reset_token_1)
        ).first()
        assert row is not None
        assert row.token_hash != reset_token_1
        # Simulate expiration first
        row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        db.commit()

    assert anon.post(
        "/api/v1/auth/reset-password",
        json={"token": reset_token_1, "new_password": "NewStrongPassword1!"},
    ).status_code == 400

    # Issue fresh reset token
    assert anon.post("/api/v1/auth/forgot-password", json={"email": "reset_user@example.com"}).status_code == 200
    reset_token_2 = extract_token_from_outbox("reset_user@example.com", "password_reset")

    ok_reset = anon.post(
        "/api/v1/auth/reset-password",
        json={"token": reset_token_2, "new_password": "NewStrongPassword1!"},
    )
    assert ok_reset.status_code == 200

    # Single-use: reusing reset_token_2 fails cleanly
    assert anon.post(
        "/api/v1/auth/reset-password",
        json={"token": reset_token_2, "new_password": "AnotherPassword2!"},
    ).status_code == 400

    # ALL prior active sessions (s1 and tc2) are invalidated immediately via token_version increment
    assert s1.get("/api/v1/auth/me").status_code == 401
    assert tc2.get("/api/v1/auth/me").status_code == 401

    # Old password fails; new password logs in
    assert anon.post(
        "/api/v1/auth/login",
        json={"email": "reset_user@example.com", "password": "OldPass123!"},
    ).status_code == 401
    ok_relogin = anon.post(
        "/api/v1/auth/login",
        json={"email": "reset_user@example.com", "password": "NewStrongPassword1!"},
    )
    assert ok_relogin.status_code == 200


def test_redis_distributed_rate_limiter_auth_rate_limits_and_security_headers():
    # 1. Verify Redis ZSET sliding-window limiter enforces shared limit across instances
    fake_redis = FakeRedisClient()
    with patch.dict(os.environ, {"REDIS_URL": "redis://fake:6379/0"}):
        get_settings.cache_clear()
        limiter_worker_a = DistributedRateLimiter(namespace="auth")
        limiter_worker_b = DistributedRateLimiter(namespace="auth")
        limiter_worker_a.set_redis_client_for_testing(fake_redis, "redis://fake:6379/0")
        limiter_worker_b.set_redis_client_for_testing(fake_redis, "redis://fake:6379/0")

        limiter_worker_a.check("user@example.com", max_requests=2, window_seconds=60)
        limiter_worker_b.check("user@example.com", max_requests=2, window_seconds=60)
        with pytest.raises(Exception) as exc_info:
            limiter_worker_a.check("user@example.com", max_requests=2, window_seconds=60)
        assert exc_info.value.status_code == 429
        assert "Retry-After" in exc_info.value.headers
    get_settings.cache_clear()

    # 2. Verify /login brute-force rate limit returns 429 cleanly
    tc = TestClient(app)
    with patch.dict(
        os.environ,
        {
            "AUTH_RATE_LIMIT_LOGIN_REQUESTS": "3",
            "AUTH_RATE_LIMIT_LOGIN_WINDOW_SECONDS": "60",
        },
    ):
        get_settings.cache_clear()
        auth_rate_limiter.reset()
        for _ in range(3):
            r = tc.post("/api/v1/auth/login", json={"email": "brute@example.com", "password": "BadPassword"})
            assert r.status_code == 401
        blocked = tc.post("/api/v1/auth/login", json={"email": "brute@example.com", "password": "BadPassword"})
        assert blocked.status_code == 429
        assert "Retry-After" in blocked.headers
    get_settings.cache_clear()

    # 3. Verify Security Headers & Restricted CORS
    health = tc.get("/health")
    assert health.headers["x-content-type-options"] == "nosniff"
    assert health.headers["x-frame-options"] == "DENY"
    assert health.headers["referrer-policy"] == "strict-origin-when-cross-origin"

    # HSTS present when behind HTTPS / production
    https_health = tc.get("/health", headers={"X-Forwarded-Proto": "https"})
    assert "strict-transport-security" in https_health.headers

    # CORS preflight allows configured origin & restricted methods/headers, rejects evil origin
    preflight_ok = tc.options(
        "/api/v1/auth/login",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "Content-Type,X-CSRF-Token",
        },
    )
    assert preflight_ok.status_code == 200
    assert preflight_ok.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert preflight_ok.headers["access-control-allow-credentials"] == "true"

    preflight_bad = tc.options(
        "/api/v1/auth/login",
        headers={
            "Origin": "https://untrusted.attacker.invalid",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert "access-control-allow-origin" not in preflight_bad.headers
