from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    generate_csrf_token,
    generate_secure_token,
    hash_one_time_token,
    hash_password,
    verify_password,
)
from app.models.learner_profile import LearnerProfile
from app.models.progress import DailyActivity, LearningProgress, QuizResult
from app.models.user import (
    EmailVerificationToken,
    PasswordResetToken,
    RevokedToken,
    User,
)
from app.schemas.auth import (
    AuthSessionResponse,
    ExportedProfileData,
    LoginRequest,
    RegisterRequest,
    UserExportResponse,
    UserResponse,
)
from app.schemas.progress import (
    DailyActivityResponse,
    LearningProgressResponse,
    QuizResultResponse,
)
from app.services.email_service import (
    send_password_reset_email,
    send_verification_email,
)
from app.services.profile_service import serialize_profile


def _is_expired(expires_at: datetime, now: Optional[datetime] = None) -> bool:
    cutoff = (now or datetime.now(timezone.utc)).replace(tzinfo=None)
    exp_cmp = expires_at.replace(tzinfo=None) if expires_at.tzinfo is not None else expires_at
    return exp_cmp <= cutoff


def create_user_session_tokens(user: User) -> tuple[str, str, int]:
    """Create JWT session token and paired CSRF token for cookie authentication."""
    settings = get_settings()
    access_token, _jti, _expire = create_access_token(
        subject=str(user.id),
        token_version=user.token_version,
    )
    csrf_token = generate_csrf_token()
    return access_token, csrf_token, settings.ACCESS_TOKEN_EXPIRE_MINUTES


def _issue_verification_token(db: Session, user: User) -> str:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    # Mark prior unused verification tokens for this user as superseded
    db.query(EmailVerificationToken).filter(
        EmailVerificationToken.user_id == user.id,
        EmailVerificationToken.used_at.is_(None),
    ).update({"used_at": now})

    raw_token = generate_secure_token()
    token_row = EmailVerificationToken(
        user_id=user.id,
        token_hash=hash_one_time_token(raw_token),
        expires_at=now + timedelta(minutes=settings.EMAIL_VERIFICATION_EXPIRE_MINUTES),
    )
    db.add(token_row)
    db.commit()
    return raw_token


def register_user(db: Session, payload: RegisterRequest) -> tuple[User, str, str, int]:
    """Register a new unverified user, store hashed verification token, and send verification email."""
    normalized_email = payload.email.strip().lower()
    existing = db.query(User).filter(User.email == normalized_email).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        full_name=payload.full_name.strip(),
        email=normalized_email,
        password_hash=hash_password(payload.password),
        is_active=True,
        email_verified=False,
        token_version=1,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    raw_verification_token = _issue_verification_token(db, user)
    send_verification_email(user.email, user.full_name, raw_verification_token)

    access_token, csrf_token, expires_in = create_user_session_tokens(user)
    return user, access_token, csrf_token, expires_in


def authenticate_user(db: Session, payload: LoginRequest) -> tuple[AuthSessionResponse, str]:
    """Verify credentials and issue cookie session metadata (JWT stays HttpOnly)."""
    cleanup_expired_revoked_tokens(db)
    normalized_email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == normalized_email).first()

    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This user account is inactive.",
        )

    access_token, csrf_token, expires_in = create_user_session_tokens(user)
    session_resp = AuthSessionResponse(
        authenticated=True,
        token_type="cookie",
        expires_in_minutes=expires_in,
        csrf_token=csrf_token,
        user=UserResponse.model_validate(user),
    )
    return session_resp, access_token


def verify_email_token(db: Session, raw_token: str) -> tuple[User, str, str, int]:
    """Verify a hashed single-use email token and mark the user as email_verified."""
    token_hash = hash_one_time_token(raw_token.strip())
    token_row = (
        db.query(EmailVerificationToken)
        .filter(EmailVerificationToken.token_hash == token_hash)
        .first()
    )
    now = datetime.now(timezone.utc)
    if token_row is None or token_row.used_at is not None or _is_expired(token_row.expires_at, now):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification link is invalid, expired, or has already been used.",
        )

    user = db.query(User).filter(User.id == token_row.user_id).first()
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification link is no longer valid.",
        )

    user.email_verified = True
    token_row.used_at = now
    db.query(EmailVerificationToken).filter(
        EmailVerificationToken.user_id == user.id,
        EmailVerificationToken.id != token_row.id,
        EmailVerificationToken.used_at.is_(None),
    ).update({"used_at": now})
    db.commit()
    db.refresh(user)

    access_token, csrf_token, expires_in = create_user_session_tokens(user)
    return user, access_token, csrf_token, expires_in


def resend_verification(db: Session, target_email: Optional[str], current_user: Optional[User]) -> str:
    """Issue and email a fresh verification token without enumerating accounts."""
    user = current_user
    if user is None and target_email:
        user = db.query(User).filter(User.email == target_email.strip().lower()).first()

    if user is None or not user.is_active:
        return "If an unverified account exists for that email, a verification link has been sent."

    if user.email_verified:
        if current_user is not None:
            return "Your email address is already verified."
        return "If an unverified account exists for that email, a verification link has been sent."

    raw_token = _issue_verification_token(db, user)
    send_verification_email(user.email, user.full_name, raw_token)
    return "If an unverified account exists for that email, a verification link has been sent."


def request_password_reset(db: Session, email: str) -> None:
    """Generate a single-use expiring password reset token hash if an active account matches."""
    settings = get_settings()
    normalized_email = email.strip().lower()
    user = db.query(User).filter(User.email == normalized_email).first()
    if user is None or not user.is_active:
        return

    now = datetime.now(timezone.utc)
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id,
        PasswordResetToken.used_at.is_(None),
    ).update({"used_at": now})

    raw_token = generate_secure_token()
    token_row = PasswordResetToken(
        user_id=user.id,
        token_hash=hash_one_time_token(raw_token),
        expires_at=now + timedelta(minutes=settings.PASSWORD_RESET_EXPIRE_MINUTES),
    )
    db.add(token_row)
    db.commit()

    send_password_reset_email(user.email, user.full_name, raw_token)


def reset_password_with_token(db: Session, raw_token: str, new_password: str) -> None:
    """Verify reset token, update password hash, burn single-use token, and invalidate all sessions."""
    token_hash = hash_one_time_token(raw_token.strip())
    token_row = (
        db.query(PasswordResetToken)
        .filter(PasswordResetToken.token_hash == token_hash)
        .first()
    )
    now = datetime.now(timezone.utc)
    if token_row is None or token_row.used_at is not None or _is_expired(token_row.expires_at, now):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password reset link is invalid, expired, or has already been used.",
        )

    user = db.query(User).filter(User.id == token_row.user_id).first()
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password reset link is no longer valid.",
        )

    user.password_hash = hash_password(new_password)
    # Bump token_version to revoke every previously issued session cookie immediately
    user.token_version = int(user.token_version or 1) + 1
    token_row.used_at = now
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id,
        PasswordResetToken.id != token_row.id,
        PasswordResetToken.used_at.is_(None),
    ).update({"used_at": now})
    db.commit()


def cleanup_expired_revoked_tokens(
    db: Session, now: datetime | None = None
) -> int:
    """Delete naturally expired rows from revoked_tokens to bound table growth."""
    cutoff = now or datetime.now(timezone.utc)
    cutoff_naive = cutoff.replace(tzinfo=None)
    # Handle both timezone-aware (PostgreSQL) and naive-stored UTC timestamps (SQLite)
    rows = db.query(RevokedToken).all()
    deleted = 0
    for row in rows:
        exp = row.expires_at
        if exp is None:
            continue
        exp_cmp = exp.replace(tzinfo=None) if exp.tzinfo is not None else exp
        if exp_cmp <= cutoff_naive:
            db.delete(row)
            deleted += 1
    if deleted:
        db.commit()
    return deleted


def revoke_token(db: Session, token_payload: dict) -> None:
    """Invalidate the current JWT by recording its jti until expiration."""
    cleanup_expired_revoked_tokens(db)
    jti = token_payload.get("jti")
    exp_ts = token_payload.get("exp")
    if not jti or not exp_ts:
        return

    existing = db.query(RevokedToken).filter(RevokedToken.jti == jti).first()
    if existing is None:
        expires_at = datetime.fromtimestamp(exp_ts, tz=timezone.utc)
        db.add(RevokedToken(jti=jti, expires_at=expires_at))
        db.commit()


def export_user_data(db: Session, user: User) -> UserExportResponse:
    """Export all data owned by the authenticated user without exposing secrets."""
    profiles = (
        db.query(LearnerProfile)
        .filter(LearnerProfile.user_id == user.id)
        .order_by(LearnerProfile.created_at.asc())
        .all()
    )
    exported_profiles = []
    for prof in profiles:
        lessons = (
            db.query(LearningProgress)
            .filter(LearningProgress.learner_profile_id == prof.id)
            .order_by(LearningProgress.created_at.asc())
            .all()
        )
        quizzes = (
            db.query(QuizResult)
            .filter(QuizResult.learner_profile_id == prof.id)
            .order_by(QuizResult.created_at.asc())
            .all()
        )
        activities = (
            db.query(DailyActivity)
            .filter(DailyActivity.learner_profile_id == prof.id)
            .order_by(DailyActivity.activity_date.asc())
            .all()
        )
        exported_profiles.append(
            ExportedProfileData(
                profile=serialize_profile(prof),
                lessons=[LearningProgressResponse.model_validate(l) for l in lessons],
                quiz_results=[QuizResultResponse.model_validate(q) for q in quizzes],
                daily_activities=[DailyActivityResponse.model_validate(a) for a in activities],
            )
        )

    return UserExportResponse(
        exported_at=datetime.now(timezone.utc),
        account=UserResponse.model_validate(user),
        learner_profiles=exported_profiles,
    )


def delete_user_account(
    db: Session,
    user: User,
    password: str,
    token_payload: dict,
) -> None:
    """Verify password, invalidate current token, and cascade-delete user account."""
    if not verify_password(password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect password. Account deletion cancelled.",
        )

    revoke_token(db, token_payload)
    db.delete(user)
    db.commit()
