from collections import deque
from dataclasses import dataclass, asdict
from datetime import datetime, timezone
from email.message import EmailMessage
import logging
import smtplib
import threading
from typing import Deque, List, Optional
from urllib.parse import urlencode

from fastapi import HTTPException, status

from app.core.config import Settings, get_settings

logger = logging.getLogger(__name__)


@dataclass
class OutboundEmailRecord:
    to_email: str
    subject: str
    purpose: str
    action_url: str
    body_text: str
    created_at: str


class DevEmailOutbox:
    """In-memory email capture strictly for local non-production testing."""

    def __init__(self, max_items: int = 100) -> None:
        self._messages: Deque[OutboundEmailRecord] = deque(maxlen=max_items)
        self._lock = threading.Lock()

    def record(self, item: OutboundEmailRecord) -> None:
        with self._lock:
            self._messages.appendleft(item)

    def list_messages(self, email: Optional[str] = None) -> List[dict]:
        normalized = (email or "").strip().lower()
        with self._lock:
            items = list(self._messages)
        if normalized:
            items = [m for m in items if m.to_email.lower() == normalized]
        return [asdict(m) for m in items]

    def clear(self) -> None:
        with self._lock:
            self._messages.clear()


dev_email_outbox = DevEmailOutbox()


def _send_via_smtp(settings: Settings, to_email: str, subject: str, body_text: str) -> None:
    msg = EmailMessage()
    msg["From"] = settings.SMTP_FROM_EMAIL
    msg["To"] = to_email
    msg["Subject"] = subject
    msg.set_content(body_text)

    if settings.SMTP_USE_SSL:
        with smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            if settings.SMTP_USERNAME:
                server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return

    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
        if settings.SMTP_USE_TLS:
            server.starttls()
        if settings.SMTP_USERNAME:
            server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
        server.send_message(msg)


def send_email_message(
    *,
    to_email: str,
    subject: str,
    purpose: str,
    action_url: str,
    body_text: str,
) -> None:
    """Send transactional email via SMTP if configured, or record in dev outbox locally."""
    settings = get_settings()
    if settings.SMTP_HOST.strip():
        try:
            _send_via_smtp(settings, to_email, subject, body_text)
        except Exception as exc:
            logger.error("SMTP delivery failed (%s).", type(exc).__name__)
            if not settings.dev_outbox_active:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Email delivery service is temporarily unavailable. Please try again later.",
                ) from exc
        else:
            return

    if settings.dev_outbox_active:
        dev_email_outbox.record(
            OutboundEmailRecord(
                to_email=to_email,
                subject=subject,
                purpose=purpose,
                action_url=action_url,
                body_text=body_text,
                created_at=datetime.now(timezone.utc).isoformat(),
            )
        )
        return

    logger.warning("Transactional email skipped in %s: SMTP_HOST is not configured.", settings.ENVIRONMENT)


def build_frontend_action_url(path: str, token: str) -> str:
    settings = get_settings()
    base = settings.FRONTEND_APP_URL.rstrip("/")
    clean_path = path if path.startswith("/") else f"/{path}"
    query = urlencode({"token": token})
    return f"{base}{clean_path}?{query}"


def send_verification_email(to_email: str, full_name: str, raw_token: str) -> None:
    verify_url = build_frontend_action_url("/verify-email", raw_token)
    subject = "Verify your SpeakMate AI email address"
    body_text = (
        f"Hello {full_name},\n\n"
        "Please verify your SpeakMate AI email address to unlock your personalized language lessons.\n"
        f"Open this link to verify your email:\n{verify_url}\n\n"
        "This link expires soon and can only be used once. If you did not create this account, ignore this email."
    )
    send_email_message(
        to_email=to_email,
        subject=subject,
        purpose="email_verification",
        action_url=verify_url,
        body_text=body_text,
    )


def send_password_reset_email(to_email: str, full_name: str, raw_token: str) -> None:
    reset_url = build_frontend_action_url("/reset-password", raw_token)
    subject = "Reset your SpeakMate AI password"
    body_text = (
        f"Hello {full_name},\n\n"
        "We received a request to reset your SpeakMate AI password.\n"
        f"Open this link to set a new password:\n{reset_url}\n\n"
        "This link expires soon and can only be used once. All active sessions will be signed out after reset.\n"
        "If you did not request a password reset, you can safely ignore this email."
    )
    send_email_message(
        to_email=to_email,
        subject=subject,
        purpose="password_reset",
        action_url=reset_url,
        body_text=body_text,
    )
