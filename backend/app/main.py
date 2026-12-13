from contextlib import asynccontextmanager
import logging
import time
import uuid

from fastapi import Depends, FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.core.config import get_settings, validate_runtime_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging_config import configure_logging, request_id_var
from app.database import Base, engine, get_db
import app.models  # noqa: F401  Ensure all ORM models are registered before create_all
from app.routers import ai, auth, profiles, progress
from app.services.rate_limiter import check_redis_health

logger = logging.getLogger("speakmate.http")


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Attach standard browser hardening headers to every HTTP response."""

    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault(
            "Permissions-Policy",
            "camera=(), geolocation=(), microphone=(self)",
        )
        settings = get_settings()
        forwarded_proto = (request.headers.get("x-forwarded-proto") or "").lower()
        if settings.is_production or request.url.scheme == "https" or forwarded_proto == "https":
            response.headers.setdefault(
                "Strict-Transport-Security",
                "max-age=31536000; includeSubDomains",
            )
        return response


class RequestLoggingMiddleware(BaseHTTPMiddleware):
    """Assign correlation request_id and log sanitized request latency without secrets or PII."""

    async def dispatch(self, request: Request, call_next):
        incoming_req_id = (request.headers.get("x-request-id") or "").strip()
        req_id = incoming_req_id[:64] if incoming_req_id else str(uuid.uuid4())
        token = request_id_var.set(req_id)
        start = time.perf_counter()
        client_ip = (request.client.host if request.client else "") or "unknown"
        try:
            response = await call_next(request)
        except Exception:
            duration_ms = round((time.perf_counter() - start) * 1000, 2)
            logger.error(
                "%s %s failed after %.2fms",
                request.method,
                request.url.path,
                duration_ms,
                extra={
                    "method": request.method,
                    "path": request.url.path,
                    "status_code": 500,
                    "duration_ms": duration_ms,
                    "client_ip": client_ip,
                },
            )
            request_id_var.reset(token)
            raise

        duration_ms = round((time.perf_counter() - start) * 1000, 2)
        response.headers["X-Request-ID"] = req_id
        if request.url.path != "/health":
            logger.info(
                "%s %s -> %s (%.2fms)",
                request.method,
                request.url.path,
                response.status_code,
                duration_ms,
                extra={
                    "method": request.method,
                    "path": request.url.path,
                    "status_code": response.status_code,
                    "duration_ms": duration_ms,
                    "client_ip": client_ip,
                },
            )
        request_id_var.reset(token)
        return response


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Validate runtime secrets, log startup readiness notes, and initialize local tables."""
    settings = get_settings()
    validate_runtime_settings(settings)
    if settings.is_production:
        if not settings.SMTP_HOST.strip():
            logger.warning("Production started without SMTP_HOST; transactional emails cannot send.")
        if not settings.REDIS_URL.strip():
            logger.warning("Production started without REDIS_URL; rate limiter using per-process memory.")
    if settings.should_create_all_on_startup:
        Base.metadata.create_all(bind=engine)
    yield


def create_app() -> FastAPI:
    configure_logging()
    settings = get_settings()
    application = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description=(
            "Backend REST API for SpeakMate AI — Personal Multilingual Language Teacher. "
            "Provides HttpOnly cookie JWT authentication, CSRF protection, email verification, "
            "family learner profile management, and learning progress tracking."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )

    register_exception_handlers(application)

    if settings.allowed_hosts_list:
        application.add_middleware(
            TrustedHostMiddleware,
            allowed_hosts=settings.allowed_hosts_list,
        )

    application.add_middleware(RequestLoggingMiddleware)
    application.add_middleware(SecurityHeadersMiddleware)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "X-CSRF-Token", "Accept", "X-Request-ID"],
    )

    application.include_router(auth.router)
    application.include_router(profiles.router)
    application.include_router(progress.router)
    application.include_router(ai.router)

    @application.get("/health", tags=["Health"], summary="Fast process liveness check")
    def health_check():
        current_settings = get_settings()
        return {
            "status": "ok",
            "service": current_settings.APP_NAME,
            "version": current_settings.APP_VERSION,
            "environment": current_settings.ENVIRONMENT,
        }

    @application.get("/health/ready", tags=["Health"], summary="Dependency readiness check (DB & Redis)")
    def readiness_check(db: Session = Depends(get_db)):
        current_settings = get_settings()
        db_start = time.perf_counter()
        db_status = "connected"
        db_latency_ms = 0.0
        try:
            db.execute(text("SELECT 1"))
            db_latency_ms = round((time.perf_counter() - db_start) * 1000, 2)
        except Exception as exc:
            logger.error("Readiness DB check failed (%s).", type(exc).__name__)
            db_status = "unavailable"

        redis_status = check_redis_health()
        db_dialect = (
            "postgresql"
            if current_settings.DATABASE_URL.startswith("postgresql")
            else "sqlite"
        )
        gemini_configured = bool(
            current_settings.GEMINI_API_KEY.strip()
            and current_settings.GEMINI_API_KEY.strip().lower()
            not in {"", "your_gemini_api_key_here", "changeme", "replace_me"}
        )
        smtp_configured = bool(current_settings.SMTP_HOST.strip())

        overall_status = (
            "unhealthy"
            if db_status != "connected"
            else ("degraded" if redis_status == "unreachable" else "ok")
        )
        payload = {
            "status": overall_status,
            "environment": current_settings.ENVIRONMENT,
            "database": {
                "dialect": db_dialect,
                "status": db_status,
                "latency_ms": db_latency_ms,
            },
            "redis": {"status": redis_status},
            "integrations": {
                "gemini_configured": gemini_configured,
                "smtp_configured": smtp_configured,
            },
        }
        code = (
            status.HTTP_503_SERVICE_UNAVAILABLE
            if db_status != "connected"
            else status.HTTP_200_OK
        )
        return JSONResponse(status_code=code, content=payload)

    return application


app = create_app()
