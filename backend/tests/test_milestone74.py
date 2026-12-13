import json
import logging
import os
from pathlib import Path
import tempfile
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"
os.environ["SECRET_KEY"] = "test-secret-key-for-milestone-74-suite-2026"

import app.models  # noqa: E402, F401
from app.core.config import get_settings  # noqa: E402
from app.core.logging_config import JsonLogFormatter, redact_sensitive_text  # noqa: E402
from app.database import Base, get_db  # noqa: E402
from app.main import app, create_app  # noqa: E402
from app.services.email_service import send_email_message  # noqa: E402
from scripts.backup_database import run_backup, verify_sqlite_backup  # noqa: E402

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
def clear_cache():
    get_settings.cache_clear()


def test_structured_logging_redaction_and_centralized_error_handling():
    # 1. Secret patterns are redacted cleanly from log messages
    raw_msg = (
        "Authorization=Bearer header.payload.sig "
        "gemini=AIzaSyDummyKeyValue1234567890123456 "
        "cookie=speakmate_session=secretjwt123; "
        "password=MySecretPassword"
    )
    scrubbed = redact_sensitive_text(raw_msg)
    assert "header.payload.sig" not in scrubbed
    assert "AIzaSyDummyKeyValue" not in scrubbed
    assert "secretjwt123" not in scrubbed
    assert "MySecretPassword" not in scrubbed
    assert "[REDACTED]" in scrubbed

    formatter = JsonLogFormatter()
    record = logging.LogRecord(
        name="speakmate.test",
        level=logging.INFO,
        pathname=__file__,
        lineno=1,
        msg="Processed request with token Bearer abc.def.ghi",
        args=(),
        exc_info=None,
    )
    record.method = "GET"
    record.path = "/health"
    record.status_code = 200
    record.duration_ms = 1.25
    parsed = json.loads(formatter.format(record))
    assert parsed["level"] == "INFO"
    assert "abc.def.ghi" not in parsed["message"]
    assert parsed["status_code"] == 200

    # 2. Request ID propagation & unhandled 500 masking (zero raw traceback exposed)
    isolated_app = create_app()
    isolated_app.dependency_overrides[get_db] = override_get_db

    @isolated_app.get("/_test/boom")
    def boom_route():
        raise RuntimeError("sensitive internal db connection failure")

    client = TestClient(isolated_app, raise_server_exceptions=False)
    res_health = client.get("/health", headers={"X-Request-ID": "req-m74-check"})
    assert res_health.status_code == 200
    assert res_health.headers["x-request-id"] == "req-m74-check"

    res_500 = client.get("/_test/boom")
    assert res_500.status_code == 500
    body_500 = res_500.json()
    assert "sensitive internal db connection failure" not in res_500.text
    assert "request_id" in body_500
    assert body_500["detail"] == "An unexpected internal server error occurred. Please try again later."


def test_readiness_health_and_trusted_host_enforcement():
    client = TestClient(app)
    ready = client.get("/health/ready")
    assert ready.status_code == 200
    payload = ready.json()
    assert payload["status"] == "ok"
    assert payload["database"]["status"] == "connected"
    assert payload["database"]["dialect"] == "sqlite"
    assert payload["redis"]["status"] == "in_memory_fallback"
    assert isinstance(payload["integrations"]["gemini_configured"], bool)

    # DB failure yields 503 unhealthy cleanly without crashing
    def broken_db():
        mock_session = MagicMock()
        mock_session.execute.side_effect = RuntimeError("DB down")
        yield mock_session

    app.dependency_overrides[get_db] = broken_db
    try:
        unhealthy = client.get("/health/ready")
        assert unhealthy.status_code == 503
        assert unhealthy.json()["status"] == "unhealthy"
        assert unhealthy.json()["database"]["status"] == "unavailable"
    finally:
        app.dependency_overrides[get_db] = override_get_db

    # TrustedHostMiddleware blocks spoofed Host header when ALLOWED_HOSTS is configured
    with patch.dict(
        os.environ,
        {
            "ALLOWED_HOSTS": "api.speakmate.example,testserver",
            "SECRET_KEY": "A9!xK2#pQ8$mL4^zW7&nR1*vB5@cY3+dF6",
            "CORS_ORIGINS": "https://app.speakmate.example",
        },
    ):
        get_settings.cache_clear()
        strict_app = create_app()
        strict_client = TestClient(strict_app)
        assert strict_client.get("/health", headers={"Host": "api.speakmate.example"}).status_code == 200
        assert strict_client.get("/health", headers={"Host": "evil.attacker.invalid"}).status_code == 400
    get_settings.cache_clear()


def test_smtp_production_ssl_and_failure_handling():
    # SMTP SSL delivery path works cleanly
    smtp_ssl_instance = MagicMock()
    smtp_ssl_cm = MagicMock()
    smtp_ssl_cm.__enter__.return_value = smtp_ssl_instance
    smtp_ssl_cm.__exit__.return_value = False

    with patch.dict(
        os.environ,
        {
            "ENVIRONMENT": "production",
            "SECRET_KEY": "A9!xK2#pQ8$mL4^zW7&nR1*vB5@cY3+dF6",
            "CORS_ORIGINS": "https://app.speakmate.example",
            "SMTP_HOST": "smtp.example.com",
            "SMTP_PORT": "465",
            "SMTP_USERNAME": "mailer",
            "SMTP_PASSWORD": "smtp-secret-value",
            "SMTP_USE_TLS": "false",
            "SMTP_USE_SSL": "true",
        },
    ):
        get_settings.cache_clear()
        with patch("app.services.email_service.smtplib.SMTP_SSL", return_value=smtp_ssl_cm) as mock_ssl:
            send_email_message(
                to_email="learner@example.com",
                subject="Verify",
                purpose="email_verification",
                action_url="https://app.speakmate.example/verify-email?token=abc",
                body_text="Hello",
            )
            mock_ssl.assert_called_once()
            smtp_ssl_instance.login.assert_called_once()
            smtp_ssl_instance.send_message.assert_called_once()

        # In production, SMTP failure maps to clean 503 HTTPException (not silent success or uncaught crash)
        with patch("app.services.email_service.smtplib.SMTP_SSL", side_effect=OSError("Connection refused")):
            from fastapi import HTTPException

            with pytest.raises(HTTPException) as exc_info:
                send_email_message(
                    to_email="learner@example.com",
                    subject="Verify",
                    purpose="email_verification",
                    action_url="https://app.speakmate.example/verify-email?token=abc",
                    body_text="Hello",
                )
            assert exc_info.value.status_code == 503
    get_settings.cache_clear()


def test_automated_backup_restore_verification_and_pruning():
    backup_dir = Path(tempfile.mkdtemp(prefix="speakmate_m74_backups_"))
    try:
        db_url = f"sqlite:///{_tmp_db.name}"
        res1 = run_backup(db_url, backup_dir, verify=True, keep=2)
        assert res1["dialect"] == "sqlite"
        assert res1["verified"] is True
        assert {"users", "learner_profiles", "learning_progress"}.issubset(set(res1["tables"]))

        # Tampered checksum raises cleanly
        with pytest.raises(RuntimeError, match="checksum mismatch"):
            verify_sqlite_backup(Path(res1["backup_path"]), expected_sha256="0" * 64)

        # Retention pruning keeps newest `keep` backups cleanly
        import time

        time.sleep(1.05)
        res2 = run_backup(db_url, backup_dir, verify=True, keep=2)
        time.sleep(1.05)
        res3 = run_backup(db_url, backup_dir, verify=True, keep=1)
        assert res3["pruned"] >= 1
        remaining_dbs = list(backup_dir.glob("*.db"))
        assert len(remaining_dbs) == 1
        assert remaining_dbs[0].name == Path(res3["backup_path"]).name
    finally:
        import shutil

        shutil.rmtree(backup_dir, ignore_errors=True)


def test_postgres_url_normalization_and_sqlite_preservation():
    from app.core.config import Settings, normalize_database_url

    assert (
        normalize_database_url("postgres://user:pass@ep-test.neon.tech/neondb?sslmode=require")
        == "postgresql+psycopg://user:pass@ep-test.neon.tech/neondb?sslmode=require"
    )
    assert (
        normalize_database_url("postgresql://user:pass@ep-test.neon.tech/neondb?sslmode=require")
        == "postgresql+psycopg://user:pass@ep-test.neon.tech/neondb?sslmode=require"
    )
    assert (
        normalize_database_url("postgresql+psycopg://user:pass@localhost:5432/speakmate_ai")
        == "postgresql+psycopg://user:pass@localhost:5432/speakmate_ai"
    )
    assert normalize_database_url("sqlite:///./speakmate.db") == "sqlite:///./speakmate.db"

    with patch.dict(
        os.environ,
        {
            "DATABASE_URL": "postgres://user:pass@ep-test.neon.tech/neondb?sslmode=require",
            "SECRET_KEY": "A9!xK2#pQ8$mL4^zW7&nR1*vB5@cY3+dF6",
        },
    ):
        cfg = Settings()
        assert cfg.DATABASE_URL == "postgresql+psycopg://user:pass@ep-test.neon.tech/neondb?sslmode=require"


def test_redis_timeouts_health_and_graceful_fallback():
    from app.services.rate_limiter import (
        DistributedRateLimiter,
        RedisSlidingWindowBackend,
        check_redis_health,
    )

    mock_client = MagicMock()
    mock_client.ping.return_value = True

    with patch.dict(
        os.environ,
        {
            "REDIS_URL": "rediss://default:secret@example.upstash.io:6379",
            "SECRET_KEY": "A9!xK2#pQ8$mL4^zW7&nR1*vB5@cY3+dF6",
        },
    ):
        get_settings.cache_clear()
        with patch("app.services.rate_limiter.redis.from_url", return_value=mock_client) as mock_from_url:
            assert check_redis_health() == "connected"
            _, kwargs = mock_from_url.call_args
            assert 3.0 <= kwargs["socket_connect_timeout"] <= 5.0
            assert 3.0 <= kwargs["socket_timeout"] <= 5.0
            mock_client.close.assert_called_once()

            backend = RedisSlidingWindowBackend("rediss://default:secret@example.upstash.io:6379")
            backend._get_client()
            _, client_kwargs = mock_from_url.call_args
            assert 3.0 <= client_kwargs["socket_connect_timeout"] <= 5.0
            assert 3.0 <= client_kwargs["socket_timeout"] <= 5.0

        mock_client.ping.side_effect = TimeoutError("TLS handshake timed out")
        with patch("app.services.rate_limiter.redis.from_url", return_value=mock_client):
            assert check_redis_health() == "unreachable"

        broken_client = MagicMock()
        broken_client.pipeline.side_effect = ConnectionError("Redis unavailable")
        limiter = DistributedRateLimiter(namespace="test_fallback")
        limiter.set_redis_client_for_testing(broken_client)
        limiter.check("user-1", max_requests=2, window_seconds=60)
        limiter.check("user-1", max_requests=2, window_seconds=60)
    get_settings.cache_clear()


def test_deployment_config_vercel_proxy_and_docker_healthcheck():
    repo_root = Path(__file__).resolve().parents[2]
    vercel_cfg = json.loads((repo_root / "vercel.json").read_text(encoding="utf-8"))
    rewrites = vercel_cfg.get("rewrites", [])
    sources = [r.get("source") for r in rewrites]
    assert "/api/:path*" in sources
    assert "/(.*)" in sources
    assert sources.index("/api/:path*") < sources.index("/(.*)")
    api_rule = next(r for r in rewrites if r.get("source") == "/api/:path*")
    assert api_rule["destination"].endswith("/api/:path*")
    assert api_rule["destination"].startswith("https://")

    dockerfile_text = (repo_root / "backend" / "Dockerfile").read_text(encoding="utf-8")
    assert "${PORT:-8000}/health" in dockerfile_text


def test_alembic_postgres_offline_ddl_uses_boolean_literals(capsys):
    from alembic import command
    from alembic.config import Config

    cfg = Config("alembic.ini")
    cfg.set_main_option("sqlalchemy.url", "postgres://user:pass@ep-test.neon.tech/neondb?sslmode=require")
    command.upgrade(cfg, "head", sql=True)
    assert cfg.get_main_option("sqlalchemy.url").startswith("postgresql+psycopg://")
    ddl = capsys.readouterr().out
    assert "CREATE TABLE users" in ddl
    assert "kid_safe_mode = 1" not in ddl
    assert "kid_safe_mode=true" in ddl
