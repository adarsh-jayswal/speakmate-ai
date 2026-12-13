from functools import lru_cache
from typing import List, Optional
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def normalize_database_url(url: str) -> str:
    """Normalize postgres:// and postgresql:// URIs to postgresql+psycopg:// while preserving SQLite."""
    clean = (url or "").strip()
    if clean.startswith("postgres://"):
        return "postgresql+psycopg://" + clean[len("postgres://") :]
    if clean.startswith("postgresql://"):
        return "postgresql+psycopg://" + clean[len("postgresql://") :]
    return clean


WEAK_DEFAULT_SECRETS = {
    "",
    "dev-secret-key-please-override-via-env",
    "change-this-to-a-secure-random-64-char-secret-in-production",
    "secret",
    "changeme",
    "your-secret-key",
    "speakmate-secret",
}


class Settings(BaseSettings):
    """Environment-driven application configuration."""

    APP_NAME: str = "SpeakMate AI API"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    LOG_LEVEL: str = "INFO"
    LOG_FORMAT: str = "auto"

    # SQLite default; swap to PostgreSQL URL (e.g. postgresql+psycopg://...) via .env
    DATABASE_URL: str = "sqlite:///./speakmate.db"
    DB_POOL_SIZE: int = 5
    DB_MAX_OVERFLOW: int = 10
    DB_POOL_RECYCLE_SECONDS: int = 1800
    RUN_CREATE_ALL_ON_STARTUP: Optional[bool] = None

    SECRET_KEY: str = "dev-secret-key-please-override-via-env"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # Cookie & CSRF security
    FRONTEND_APP_URL: str = "http://localhost:5173"
    AUTH_COOKIE_NAME: str = "speakmate_session"
    CSRF_COOKIE_NAME: str = "speakmate_csrf"
    COOKIE_SECURE: Optional[bool] = None
    COOKIE_SAMESITE: str = "lax"
    COOKIE_DOMAIN: str = ""

    # Verification & password reset tokens
    EMAIL_VERIFICATION_EXPIRE_MINUTES: int = 1440
    PASSWORD_RESET_EXPIRE_MINUTES: int = 30

    # SMTP & local dev email testing
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "no-reply@speakmate.local"
    SMTP_USE_TLS: bool = True
    SMTP_USE_SSL: bool = False
    DEV_OUTBOX_ENABLED: bool = True

    # CORS Origins & Trusted Hosts (comma-separated, no wildcards in production)
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173"
    ALLOWED_HOSTS: str = ""

    # Redis & Rate limiting (empty REDIS_URL uses clearly documented in-memory dev fallback)
    REDIS_URL: str = ""
    REDIS_CONNECT_TIMEOUT_SECONDS: float = 4.0
    REDIS_SOCKET_TIMEOUT_SECONDS: float = 4.0
    AUTH_RATE_LIMIT_LOGIN_REQUESTS: int = 10
    AUTH_RATE_LIMIT_LOGIN_WINDOW_SECONDS: int = 300
    AUTH_RATE_LIMIT_REGISTER_REQUESTS: int = 5
    AUTH_RATE_LIMIT_REGISTER_WINDOW_SECONDS: int = 300
    AUTH_RATE_LIMIT_RECOVERY_REQUESTS: int = 5
    AUTH_RATE_LIMIT_RECOVERY_WINDOW_SECONDS: int = 300

    # Gemini AI settings
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"
    GEMINI_FALLBACK_MODEL: str = "gemini-3.5-flash"
    AI_RATE_LIMIT_REQUESTS: int = 30
    AI_RATE_LIMIT_WINDOW_SECONDS: int = 60
    AI_REQUEST_TIMEOUT_SECONDS: int = 30
    MAX_IMAGE_UPLOAD_BYTES: int = 5 * 1024 * 1024
    MAX_AUDIO_UPLOAD_BYTES: int = 10 * 1024 * 1024

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def _normalize_db_url(cls, value: object) -> object:
        if isinstance(value, str):
            return normalize_database_url(value)
        return value

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT.strip().lower() == "production"

    @property
    def cookie_secure(self) -> bool:
        if self.COOKIE_SECURE is not None:
            return self.COOKIE_SECURE
        return self.is_production

    @property
    def cookie_samesite(self) -> str:
        val = self.COOKIE_SAMESITE.strip().lower()
        return val if val in {"lax", "strict", "none"} else "lax"

    @property
    def dev_outbox_active(self) -> bool:
        # Never allow the dev outbox endpoint or memory capture in production
        return (not self.is_production) and bool(self.DEV_OUTBOX_ENABLED)

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def allowed_hosts_list(self) -> List[str]:
        return [host.strip() for host in self.ALLOWED_HOSTS.split(",") if host.strip()]

    @property
    def should_create_all_on_startup(self) -> bool:
        if self.RUN_CREATE_ALL_ON_STARTUP is not None:
            return self.RUN_CREATE_ALL_ON_STARTUP
        if self.DATABASE_URL.startswith("sqlite"):
            return True
        return not self.is_production


def validate_runtime_settings(settings: Settings) -> None:
    """Validate critical runtime settings, strictly enforcing secrets in production."""
    if settings.COOKIE_SAMESITE.strip().lower() not in {"lax", "strict", "none"}:
        raise ValueError("COOKIE_SAMESITE must be one of 'lax', 'strict', or 'none'.")

    if settings.is_production:
        secret = (settings.SECRET_KEY or "").strip()
        if (
            secret.lower() in WEAK_DEFAULT_SECRETS
            or len(secret) < 32
            or len(set(secret)) < 8
        ):
            raise ValueError(
                "Invalid SECRET_KEY for production: must be a strong random secret of at least 32 characters."
            )

        if not settings.cors_origins_list or "*" in settings.cors_origins_list:
            raise ValueError(
                "Invalid CORS_ORIGINS for production: explicit non-wildcard frontend origins are required."
            )

        if "*" in settings.allowed_hosts_list:
            raise ValueError(
                "Invalid ALLOWED_HOSTS for production: wildcard '*' is forbidden."
            )

        if not settings.FRONTEND_APP_URL.strip():
            raise ValueError("FRONTEND_APP_URL must be configured in production.")

        if settings.cookie_samesite == "none" and not settings.cookie_secure:
            raise ValueError("COOKIE_SECURE must be True when COOKIE_SAMESITE='none' in production.")


@lru_cache
def get_settings() -> Settings:
    return Settings()
