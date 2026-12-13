from typing import Optional

from fastapi import APIRouter, Body, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.dependencies import (
    get_current_token_payload,
    get_current_user,
    get_verified_user,
    verify_csrf_double_submit,
)
from app.core.security import generate_csrf_token
from app.database import get_db
from app.models.user import User
from app.schemas.auth import (
    AccountDeleteRequest,
    AuthSessionResponse,
    CsrfResponse,
    DevOutboxResponse,
    ForgotPasswordRequest,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    ResendVerificationRequest,
    ResetPasswordRequest,
    UserExportResponse,
    UserResponse,
    VerifyEmailRequest,
)
from app.services import auth_service
from app.services.email_service import dev_email_outbox
from app.services.rate_limiter import auth_rate_limiter

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])


def _client_ip(request: Request) -> str:
    return (request.client.host if request.client else "") or "unknown"


def _set_auth_cookies(response: Response, access_token: str, csrf_token: str) -> None:
    settings = get_settings()
    max_age = settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
    domain = settings.COOKIE_DOMAIN.strip() or None
    response.set_cookie(
        key=settings.AUTH_COOKIE_NAME,
        value=access_token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        max_age=max_age,
        path="/",
        domain=domain,
    )
    response.set_cookie(
        key=settings.CSRF_COOKIE_NAME,
        value=csrf_token,
        httponly=False,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        max_age=max_age,
        path="/",
        domain=domain,
    )


def _set_csrf_cookie(response: Response, csrf_token: str) -> None:
    settings = get_settings()
    max_age = settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
    domain = settings.COOKIE_DOMAIN.strip() or None
    response.set_cookie(
        key=settings.CSRF_COOKIE_NAME,
        value=csrf_token,
        httponly=False,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        max_age=max_age,
        path="/",
        domain=domain,
    )


def _clear_auth_cookies(response: Response) -> None:
    settings = get_settings()
    domain = settings.COOKIE_DOMAIN.strip() or None
    response.delete_cookie(
        key=settings.AUTH_COOKIE_NAME,
        path="/",
        domain=domain,
        secure=settings.cookie_secure,
        httponly=True,
        samesite=settings.cookie_samesite,
    )
    response.delete_cookie(
        key=settings.CSRF_COOKIE_NAME,
        path="/",
        domain=domain,
        secure=settings.cookie_secure,
        httponly=False,
        samesite=settings.cookie_samesite,
    )


@router.get(
    "/csrf",
    response_model=CsrfResponse,
    summary="Issue or read CSRF double-submit token",
)
def get_csrf_token(request: Request, response: Response):
    settings = get_settings()
    existing_csrf = request.cookies.get(settings.CSRF_COOKIE_NAME)
    csrf_token = existing_csrf or generate_csrf_token()
    if not existing_csrf:
        _set_csrf_cookie(response, csrf_token)
    return CsrfResponse(
        csrf_token=csrf_token,
        authenticated=bool(request.cookies.get(settings.AUTH_COOKIE_NAME)),
    )


@router.post(
    "/register",
    response_model=AuthSessionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user account and send verification email",
)
def register(
    request: Request,
    response: Response,
    payload: RegisterRequest,
    db: Session = Depends(get_db),
):
    verify_csrf_double_submit(request)
    settings = get_settings()
    ip = _client_ip(request)
    auth_rate_limiter.check(
        f"register:ip:{ip}",
        settings.AUTH_RATE_LIMIT_REGISTER_REQUESTS,
        settings.AUTH_RATE_LIMIT_REGISTER_WINDOW_SECONDS,
    )

    user, access_token, csrf_token, expires_in = auth_service.register_user(db, payload)
    _set_auth_cookies(response, access_token, csrf_token)
    return AuthSessionResponse(
        authenticated=True,
        token_type="cookie",
        expires_in_minutes=expires_in,
        csrf_token=csrf_token,
        user=UserResponse.model_validate(user),
        message="Account created. Please check your email to verify your account before learning.",
    )


@router.post(
    "/login",
    response_model=AuthSessionResponse,
    summary="Authenticate user and set HttpOnly session cookie",
)
def login(
    request: Request,
    response: Response,
    payload: LoginRequest,
    db: Session = Depends(get_db),
):
    verify_csrf_double_submit(request)
    settings = get_settings()
    ip = _client_ip(request)
    normalized_email = payload.email.strip().lower()
    auth_rate_limiter.check(
        f"login:acct:{normalized_email}",
        settings.AUTH_RATE_LIMIT_LOGIN_REQUESTS,
        settings.AUTH_RATE_LIMIT_LOGIN_WINDOW_SECONDS,
    )
    auth_rate_limiter.check(
        f"login:ip:{ip}",
        max(settings.AUTH_RATE_LIMIT_LOGIN_REQUESTS * 3, 25),
        settings.AUTH_RATE_LIMIT_LOGIN_WINDOW_SECONDS,
    )

    session_resp, access_token = auth_service.authenticate_user(db, payload)
    _set_auth_cookies(response, access_token, session_resp.csrf_token)
    return session_resp


@router.get(
    "/me",
    response_model=AuthSessionResponse,
    summary="Get the currently authenticated user and ensure CSRF token cookie",
)
def read_current_user(
    request: Request,
    response: Response,
    current_user: User = Depends(get_current_user),
):
    settings = get_settings()
    csrf_token = request.cookies.get(settings.CSRF_COOKIE_NAME) or generate_csrf_token()
    if not request.cookies.get(settings.CSRF_COOKIE_NAME):
        _set_csrf_cookie(response, csrf_token)
    return AuthSessionResponse(
        authenticated=True,
        token_type="cookie",
        expires_in_minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
        csrf_token=csrf_token,
        user=UserResponse.model_validate(current_user),
    )


@router.post(
    "/verify-email",
    response_model=AuthSessionResponse,
    summary="Verify email using single-use expiring token",
)
def verify_email(
    request: Request,
    response: Response,
    payload: VerifyEmailRequest,
    db: Session = Depends(get_db),
):
    verify_csrf_double_submit(request)
    user, access_token, csrf_token, expires_in = auth_service.verify_email_token(db, payload.token)
    _set_auth_cookies(response, access_token, csrf_token)
    return AuthSessionResponse(
        authenticated=True,
        token_type="cookie",
        expires_in_minutes=expires_in,
        csrf_token=csrf_token,
        user=UserResponse.model_validate(user),
        message="Email verified successfully. Your learning workspace is now unlocked.",
    )


@router.post(
    "/resend-verification",
    response_model=MessageResponse,
    summary="Resend verification email",
)
def resend_verification_email(
    request: Request,
    payload: ResendVerificationRequest = Body(default=ResendVerificationRequest()),
    db: Session = Depends(get_db),
):
    verify_csrf_double_submit(request)
    settings = get_settings()
    ip = _client_ip(request)
    auth_rate_limiter.check(
        f"resend:ip:{ip}",
        settings.AUTH_RATE_LIMIT_RECOVERY_REQUESTS,
        settings.AUTH_RATE_LIMIT_RECOVERY_WINDOW_SECONDS,
    )

    current_user: Optional[User] = None
    if request.cookies.get(settings.AUTH_COOKIE_NAME):
        try:
            token_payload = get_current_token_payload(request=request, db=db)
            current_user = get_current_user(payload=token_payload, db=db)
        except HTTPException:
            current_user = None

    msg = auth_service.resend_verification(db, payload.email, current_user)
    return MessageResponse(message=msg)


@router.post(
    "/forgot-password",
    response_model=MessageResponse,
    summary="Request password reset link with generic anti-enumeration response",
)
def forgot_password(
    request: Request,
    payload: ForgotPasswordRequest,
    db: Session = Depends(get_db),
):
    verify_csrf_double_submit(request)
    settings = get_settings()
    ip = _client_ip(request)
    normalized_email = payload.email.strip().lower()
    auth_rate_limiter.check(
        f"forgot:acct:{normalized_email}",
        settings.AUTH_RATE_LIMIT_RECOVERY_REQUESTS,
        settings.AUTH_RATE_LIMIT_RECOVERY_WINDOW_SECONDS,
    )
    auth_rate_limiter.check(
        f"forgot:ip:{ip}",
        max(settings.AUTH_RATE_LIMIT_RECOVERY_REQUESTS * 2, 10),
        settings.AUTH_RATE_LIMIT_RECOVERY_WINDOW_SECONDS,
    )

    auth_service.request_password_reset(db, payload.email)
    return MessageResponse(
        message="If an account with that email exists, password reset instructions have been sent."
    )


@router.post(
    "/reset-password",
    response_model=MessageResponse,
    summary="Reset password using single-use expiring token and revoke existing sessions",
)
def reset_password(
    request: Request,
    response: Response,
    payload: ResetPasswordRequest,
    db: Session = Depends(get_db),
):
    verify_csrf_double_submit(request)
    settings = get_settings()
    ip = _client_ip(request)
    auth_rate_limiter.check(
        f"reset:ip:{ip}",
        settings.AUTH_RATE_LIMIT_RECOVERY_REQUESTS,
        settings.AUTH_RATE_LIMIT_RECOVERY_WINDOW_SECONDS,
    )

    auth_service.reset_password_with_token(db, payload.token, payload.new_password)
    _clear_auth_cookies(response)
    return MessageResponse(
        message="Password reset successfully. Please log in with your new password."
    )


@router.get(
    "/dev-outbox",
    response_model=DevOutboxResponse,
    summary="Local non-production outbox for inspecting verification/reset emails",
)
def read_dev_outbox(email: Optional[str] = Query(default=None)):
    settings = get_settings()
    if not settings.dev_outbox_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found.")
    return DevOutboxResponse(messages=dev_email_outbox.list_messages(email=email))


@router.post(
    "/logout",
    response_model=MessageResponse,
    summary="Invalidate current JWT session and clear authentication cookies",
)
def logout(
    response: Response,
    token_payload: dict = Depends(get_current_token_payload),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    auth_service.revoke_token(db, token_payload)
    _clear_auth_cookies(response)
    return MessageResponse(message="Successfully logged out. Session has been invalidated.")


@router.get(
    "/export",
    response_model=UserExportResponse,
    summary="Export all authenticated user account, profile, and progress data",
)
def export_my_data(
    current_user: User = Depends(get_verified_user),
    db: Session = Depends(get_db),
):
    return auth_service.export_user_data(db, current_user)


@router.delete(
    "/me",
    response_model=MessageResponse,
    summary="Permanently delete the authenticated user account and all learner data",
)
def delete_my_account(
    response: Response,
    payload: AccountDeleteRequest = Body(...),
    token_payload: dict = Depends(get_current_token_payload),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    auth_service.delete_user_account(
        db=db,
        user=current_user,
        password=payload.password,
        token_payload=token_payload,
    )
    _clear_auth_cookies(response)
    return MessageResponse(message="Account and associated learner data deleted permanently.")
