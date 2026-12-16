from contextvars import ContextVar
from datetime import datetime, timezone
import json
import logging
import re
from typing import Any, Dict

from app.core.config import get_settings

request_id_var: ContextVar[str] = ContextVar("request_id", default="-")

_SENSITIVE_PATTERNS = [
    re.compile(r"(Bearer\s+)[A-Za-z0-9._-]+", re.IGNORECASE),
    re.compile(r"AIza[0-9A-Za-z_-]{20,}"),
    re.compile(r"([?&](?:api_)?key=)[^&\s\"']+", re.IGNORECASE),
    re.compile(r"(speakmate_session=)[^;\s]+", re.IGNORECASE),
    re.compile(r"(speakmate_csrf=)[^;\s]+", re.IGNORECASE),
    re.compile(r"((?:smtp_)?password[\"']?\s*[:=]\s*[\"']?)[^\"',\s}]+", re.IGNORECASE),
    re.compile(r"(secret_key[\"']?\s*[:=]\s*[\"']?)[^\"',\s}]+", re.IGNORECASE),
]


def redact_sensitive_text(message: str) -> str:
    """Redact credentials, API keys, and session cookies from log output."""
    sanitized = str(message)
    for pattern in _SENSITIVE_PATTERNS:
        if pattern.groups:
            sanitized = pattern.sub(r"\1[REDACTED]", sanitized)
        else:
            sanitized = pattern.sub("[REDACTED]", sanitized)
    return sanitized


class SensitiveDataFilter(logging.Filter):
    """Attach request_id and scrub secrets from log records."""

    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = request_id_var.get("-")
        if isinstance(record.msg, str):
            record.msg = redact_sensitive_text(record.msg)
        if record.args:
            if isinstance(record.args, tuple):
                record.args = tuple(
                    redact_sensitive_text(a) if isinstance(a, str) else a
                    for a in record.args
                )
            elif isinstance(record.args, dict):
                record.args = {
                    k: redact_sensitive_text(v) if isinstance(v, str) else v
                    for k, v in record.args.items()
                }
        return True


class JsonLogFormatter(logging.Formatter):
    """Structured single-line JSON log formatter for production aggregators."""

    def format(self, record: logging.LogRecord) -> str:
        payload: Dict[str, Any] = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "request_id": getattr(record, "request_id", request_id_var.get("-")),
            "message": redact_sensitive_text(record.getMessage()),
        }
        for field in ("method", "path", "status_code", "duration_ms", "client_ip"):
            if hasattr(record, field):
                payload[field] = getattr(record, field)
        if record.exc_info and record.exc_info[0] is not None:
            payload["exception_type"] = record.exc_info[0].__name__
            payload["exception"] = redact_sensitive_text(self.formatException(record.exc_info))
        return json.dumps(payload, ensure_ascii=False)


class DevLogFormatter(logging.Formatter):
    """Readable single-line formatter for local development."""

    def format(self, record: logging.LogRecord) -> str:
        req_id = getattr(record, "request_id", request_id_var.get("-"))
        base = (
            f"{datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S')} "
            f"[{record.levelname}] [{req_id}] {record.name}: "
            f"{redact_sensitive_text(record.getMessage())}"
        )
        if record.exc_info and record.exc_info[0] is not None:
            base = f"{base}\n{redact_sensitive_text(self.formatException(record.exc_info))}"
        return base


def configure_logging() -> None:
    """Configure application-wide logging cleanly without duplicating handlers."""
    settings = get_settings()
    level_name = (settings.LOG_LEVEL or "INFO").strip().upper()
    level = getattr(logging, level_name, logging.INFO)

    fmt_mode = (settings.LOG_FORMAT or "auto").strip().lower()
    use_json = fmt_mode == "json" or (fmt_mode == "auto" and settings.is_production)
    formatter: logging.Formatter = JsonLogFormatter() if use_json else DevLogFormatter()

    root_logger = logging.getLogger()
    root_logger.setLevel(level)

    # Clear existing handlers we added previously to avoid duplicate log lines on reload/tests
    for existing in list(root_logger.handlers):
        if getattr(existing, "_speakmate_handler", False):
            root_logger.removeHandler(existing)

    handler = logging.StreamHandler()
    handler._speakmate_handler = True  # type: ignore[attr-defined]
    handler.setLevel(level)
    handler.setFormatter(formatter)
    handler.addFilter(SensitiveDataFilter())

    if not root_logger.handlers:
        root_logger.addHandler(handler)
    else:
        # Ensure at least our formatted stream handler is active without fighting pytest caplog
        non_caplog = [h for h in root_logger.handlers if "LogCaptureHandler" not in type(h).__name__]
        for h in non_caplog:
            root_logger.removeHandler(h)
        root_logger.addHandler(handler)

    # Reduce noisy third-party debug logs
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpcore").setLevel(logging.WARNING)
