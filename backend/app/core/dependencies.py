import hmac

from fastapi import Depends, HTTPException, Request, status
import jwt
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import decode_access_token
from app.database import get_db
from app.models.user import RevokedToken, User

STATE_CHANGING_METHODS = {"POST", "PUT", "PATCH", "DELETE"}
CSRF_HEADER_NAME = "X-CSRF-Token"


def verify_csrf_double_submit(request: Request) -> None:
    """Enforce Origin check and CSRF double-submit token for cookie-authenticated mutations."""
    if request.method.upper() not in STATE_CHANGING_METHODS:
        return

    settings = get_settings()
    origin = (request.headers.get("origin") or "").strip().rstrip("/")
    if origin and origin not in [o.rstrip("/") for o in settings.cors_origins_list]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Origin not permitted.",
        )

    session_cookie = request.cookies.get(settings.AUTH_COOKIE_NAME)
    if not session_cookie:
        return

    csrf_cookie = request.cookies.get(settings.CSRF_COOKIE_NAME) or ""
    csrf_header = request.headers.get(CSRF_HEADER_NAME) or ""
    if not csrf_cookie or not csrf_header or not hmac.compare_digest(csrf_cookie, csrf_header):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="CSRF validation failed. Please refresh the page and try again.",
        )


def _extract_session_token(request: Request) -> str:
    """Read the JWT access token strictly from the HttpOnly session cookie."""
    settings = get_settings()
    token = request.cookies.get(settings.AUTH_COOKIE_NAME)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication session required. Please log in.",
        )
    return token


def get_current_token_payload(
    request: Request,
    db: Session = Depends(get_db),
) -> dict:
    """Validate HttpOnly session cookie JWT, enforce CSRF on writes, and check logout revocation."""
    verify_csrf_double_submit(request)
    token = _extract_session_token(request)

    try:
        payload = decode_access_token(token)
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has expired. Please log in again.",
        )
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication session.",
        )

    jti = payload.get("jti")
    if jti:
        revoked = db.query(RevokedToken).filter(RevokedToken.jti == jti).first()
        if revoked is not None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session has been invalidated. Please log in again.",
            )

    return payload


def get_current_user(
    payload: dict = Depends(get_current_token_payload),
    db: Session = Depends(get_db),
) -> User:
    """Resolve and return the currently authenticated active user, verifying token_version."""
    sub = payload.get("sub")
    if not sub:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token subject.",
        )

    try:
        user_id = int(sub)
        token_version = int(payload.get("ver"))
    except (TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication session.",
        )

    user = db.query(User).filter(User.id == user_id).first()
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or inactive.",
        )

    if token_version != user.token_version:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session invalidated after security update. Please log in again.",
        )
    return user


def get_verified_user(
    current_user: User = Depends(get_current_user),
) -> User:
    """Ensure the authenticated user has completed email verification before accessing learning features."""
    if not current_user.email_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email verification required before accessing learning features.",
        )
    return current_user
