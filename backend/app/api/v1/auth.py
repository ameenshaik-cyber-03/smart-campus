"""
Smart Campus – Authentication API Router
Implements: Register, Login (with rate limiting), Logout, Refresh,
Password Reset, Email Verification, 2FA (TOTP).
All security enforced server-side.
"""
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from datetime import datetime, timedelta, timezone
from typing import Optional
import logging
import json

from app.core.database import get_db
from app.core.security import (
    hash_password, verify_password, create_access_token,
    create_refresh_token, decode_token, generate_secure_token,
    hash_token, generate_session_code, needs_rehash,
)
from app.core.config import settings
from app.core.exceptions import CredentialsException, ConflictException, TooManyRequestsException
from app.core.limiter import limiter
from app.models import (
    User, UserSession, PasswordResetToken, TwoFactorSettings,
    LoginAttempt, EmailVerificationToken, UserRole,
)
from app.schemas.schemas import (
    RegisterRequest, LoginRequest, TokenResponse, UserResponse,
    ForgotPasswordRequest, ResetPasswordRequest, VerifyEmailRequest,
    SetupTFARequest, VerifyTFARequest, DisableTFARequest, TFASetupResponse,
    RefreshRequest, MessageOut,
)
from app.services.email_service import send_password_reset_email, send_verification_email
from app.services.audit_service import log_action
from app.api.deps import get_current_user

router = APIRouter()
logger = logging.getLogger(__name__)

MAX_FAILED_ATTEMPTS = 10
LOCKOUT_MINUTES = 30
PROGRESSIVE_DELAYS = {3: 2, 5: 5, 7: 10}  # attempts: seconds


@router.post("/register", response_model=MessageOut, status_code=201)
@limiter.limit("5/minute")
async def register(
    request: Request,
    body: RegisterRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    # Check email uniqueness
    result = await db.execute(select(User).where(User.institutional_email == body.institutional_email))
    if result.scalar_one_or_none():
        raise ConflictException("An account with this email already exists.")

    # Check student ID uniqueness
    result = await db.execute(select(User).where(User.employee_student_id == body.employee_student_id))
    if result.scalar_one_or_none():
        raise ConflictException("An account with this ID already exists.")

    user = User(
        full_name=body.full_name,
        institutional_email=body.institutional_email,
        employee_student_id=body.employee_student_id,
        department_id=body.department_id,
        role=body.role,
        password_hash=hash_password(body.password),
        is_active=True,
        is_email_verified=False,
    )
    db.add(user)
    await db.flush()

    # Create email verification token
    raw_token = generate_secure_token()
    ev_token = EmailVerificationToken(
        user_id=user.user_id,
        token_hash=hash_token(raw_token),
        expires_at=datetime.now(timezone.utc) + timedelta(hours=24),
    )
    db.add(ev_token)
    await db.commit()

    background_tasks.add_task(send_verification_email, body.institutional_email, body.full_name, raw_token)
    await log_action(db, None, "user_registered", "user", user.user_id, request)

    return {"message": "Registration successful. Please check your email to verify your account."}


@router.post("/login", response_model=TokenResponse)
@limiter.limit("20/15minutes")
async def login(
    request: Request,
    response: Response,
    body: LoginRequest,
    db: AsyncSession = Depends(get_db),
):
    ip = request.client.host if request.client else "unknown"

    # Find user
    result = await db.execute(select(User).where(User.institutional_email == body.email))
    user = result.scalar_one_or_none()

    if not user or not user.is_active:
        await _record_attempt(db, body.email, ip, False)
        raise CredentialsException("Invalid credentials. Please try again.")

    # Check lockout
    if user.locked_until and user.locked_until > datetime.now(timezone.utc):
        wait = int((user.locked_until - datetime.now(timezone.utc)).total_seconds() / 60)
        raise CredentialsException(f"Account temporarily locked. Please try again in {wait} minutes.")

    # Verify password
    if not verify_password(body.password, user.password_hash):
        user.failed_login_attempts += 1
        if user.failed_login_attempts >= MAX_FAILED_ATTEMPTS:
            user.locked_until = datetime.now(timezone.utc) + timedelta(minutes=LOCKOUT_MINUTES)
        await db.commit()
        await _record_attempt(db, body.email, ip, False)
        raise CredentialsException("Invalid credentials. Please try again.")

    # Rehash if needed
    if needs_rehash(user.password_hash):
        user.password_hash = hash_password(body.password)

    # Reset failed attempts
    user.failed_login_attempts = 0
    user.locked_until = None

    # Check 2FA
    tfa_result = await db.execute(
        select(TwoFactorSettings).where(
            TwoFactorSettings.user_id == user.user_id,
            TwoFactorSettings.is_enabled == True,
        )
    )
    tfa = tfa_result.scalar_one_or_none()
    if tfa:
        # Return partial token requiring 2FA
        partial_token = create_access_token(
            {"sub": user.user_id, "requires_2fa": True},
            expires_delta=timedelta(minutes=5),
        )
        await db.commit()
        return {
            "access_token": partial_token,
            "refresh_token": "",
            "token_type": "bearer",
            "requires_2fa": True,
            "user": UserResponse.model_validate(user),
        }

    # Create session
    access_token, refresh_token = await _create_tokens_and_session(
        db, user, request, body.remember_me
    )
    await db.commit()
    await _record_attempt(db, body.email, ip, True)
    await log_action(db, user.user_id, "user_login", "user", user.user_id, request)

    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        samesite="strict",
        secure=not settings.DEBUG,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        user=UserResponse.model_validate(user),
    )


@router.post("/verify-2fa", response_model=TokenResponse)
async def verify_2fa(
    request: Request,
    response: Response,
    body: VerifyTFARequest,
    db: AsyncSession = Depends(get_db),
):
    import pyotp

    auth_header = request.headers.get("Authorization", "")
    partial_token = auth_header.replace("Bearer ", "") if auth_header else ""
    if not partial_token:
        raise CredentialsException()

    payload = decode_token(partial_token)
    if not payload or not payload.get("requires_2fa"):
        raise CredentialsException()

    user_id = payload.get("sub")
    result = await db.execute(select(User).where(User.user_id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise CredentialsException()

    tfa_result = await db.execute(
        select(TwoFactorSettings).where(TwoFactorSettings.user_id == user_id)
    )
    tfa = tfa_result.scalar_one_or_none()
    if not tfa or not tfa.secret_encrypted:
        raise CredentialsException("2FA not configured.")

    if tfa.otp_attempts >= 3:
        raise TooManyRequestsException("Too many OTP attempts. Please log in again.")

    totp = pyotp.TOTP(tfa.secret_encrypted)
    if not totp.verify(body.totp_code, valid_window=1):
        tfa.otp_attempts += 1
        await db.commit()
        raise CredentialsException("Invalid verification code.")

    tfa.otp_attempts = 0
    tfa.last_used_at = datetime.now(timezone.utc)

    access_token, refresh_token = await _create_tokens_and_session(db, user, request, False)
    await db.commit()

    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        samesite="strict",
        secure=not settings.DEBUG,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=UserResponse.model_validate(user),
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(
    request: Request,
    response: Response,
    body: RefreshRequest,
    db: AsyncSession = Depends(get_db),
):
    payload = decode_token(body.refresh_token)
    if not payload or payload.get("type") != "refresh":
        raise CredentialsException("Invalid refresh token.")

    user_id = payload.get("sub")
    result = await db.execute(select(User).where(User.user_id == user_id, User.is_active == True))
    user = result.scalar_one_or_none()
    if not user:
        raise CredentialsException()

    access_token, new_refresh_token = await _create_tokens_and_session(db, user, request, False)
    await db.commit()

    return TokenResponse(
        access_token=access_token,
        refresh_token=new_refresh_token,
        user=UserResponse.model_validate(user),
    )


@router.post("/logout", response_model=MessageOut)
async def logout(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.replace("Bearer ", "") if auth_header else request.cookies.get("access_token", "")

    if token:
        token_hash = hash_token(token)
        result = await db.execute(select(UserSession).where(UserSession.token_hash == token_hash))
        session = result.scalar_one_or_none()
        if session:
            session.revoked_at = datetime.now(timezone.utc)
            await db.commit()

    response.delete_cookie("access_token")
    await log_action(db, current_user.user_id, "user_logout", "user", current_user.user_id, request)
    return {"message": "Logged out successfully."}


@router.post("/logout-all", response_model=MessageOut)
async def logout_all(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    now = datetime.now(timezone.utc)
    result = await db.execute(
        select(UserSession).where(
            UserSession.user_id == current_user.user_id,
            UserSession.revoked_at.is_(None),
        )
    )
    sessions = result.scalars().all()
    for s in sessions:
        s.revoked_at = now
    await db.commit()
    response.delete_cookie("access_token")
    return {"message": "Logged out from all devices."}


@router.post("/forgot-password", response_model=MessageOut)
@limiter.limit("3/15minutes")
async def forgot_password(
    request: Request,
    body: ForgotPasswordRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    # Always return same message to prevent email enumeration
    result = await db.execute(select(User).where(User.institutional_email == body.email))
    user = result.scalar_one_or_none()

    if user and user.is_active:
        # Invalidate old tokens
        old_tokens = await db.execute(
            select(PasswordResetToken).where(
                PasswordResetToken.user_id == user.user_id,
                PasswordResetToken.used_at.is_(None),
            )
        )
        for t in old_tokens.scalars().all():
            t.used_at = datetime.now(timezone.utc)

        raw_token = generate_secure_token()
        reset_token = PasswordResetToken(
            user_id=user.user_id,
            token_hash=hash_token(raw_token),
            expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
        )
        db.add(reset_token)
        await db.commit()
        background_tasks.add_task(send_password_reset_email, body.email, user.full_name, raw_token)

    return {"message": "If this email is registered, you'll receive a reset link shortly."}


@router.post("/reset-password", response_model=MessageOut)
async def reset_password(
    request: Request,
    body: ResetPasswordRequest,
    db: AsyncSession = Depends(get_db),
):
    token_hash = hash_token(body.token)
    result = await db.execute(
        select(PasswordResetToken).where(
            PasswordResetToken.token_hash == token_hash,
            PasswordResetToken.used_at.is_(None),
            PasswordResetToken.expires_at > datetime.now(timezone.utc),
        )
    )
    reset_token = result.scalar_one_or_none()
    if not reset_token:
        raise HTTPException(status_code=400, detail="Reset link is invalid or has expired.")

    result = await db.execute(select(User).where(User.user_id == reset_token.user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=400, detail="User not found.")

    user.password_hash = hash_password(body.new_password)
    reset_token.used_at = datetime.now(timezone.utc)

    # Revoke all sessions on password change
    sessions = await db.execute(
        select(UserSession).where(UserSession.user_id == user.user_id, UserSession.revoked_at.is_(None))
    )
    for s in sessions.scalars().all():
        s.revoked_at = datetime.now(timezone.utc)

    await db.commit()
    await log_action(db, user.user_id, "password_reset", "user", user.user_id, request)
    return {"message": "Password reset successfully. Please log in with your new password."}


@router.post("/verify-email", response_model=MessageOut)
async def verify_email(
    body: VerifyEmailRequest,
    db: AsyncSession = Depends(get_db),
):
    token_hash = hash_token(body.token)
    result = await db.execute(
        select(EmailVerificationToken).where(
            EmailVerificationToken.token_hash == token_hash,
            EmailVerificationToken.used_at.is_(None),
            EmailVerificationToken.expires_at > datetime.now(timezone.utc),
        )
    )
    ev_token = result.scalar_one_or_none()
    if not ev_token:
        raise HTTPException(status_code=400, detail="Verification link is invalid or expired.")

    result = await db.execute(select(User).where(User.user_id == ev_token.user_id))
    user = result.scalar_one_or_none()
    if user:
        user.is_email_verified = True
    ev_token.used_at = datetime.now(timezone.utc)
    await db.commit()
    return {"message": "Email verified successfully. You can now log in."}


@router.post("/setup-2fa", response_model=TFASetupResponse)
async def setup_2fa(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    import pyotp
    import secrets as sc

    secret = pyotp.random_base32()
    totp = pyotp.TOTP(secret)
    qr_uri = totp.provisioning_uri(name=current_user.institutional_email, issuer_name=settings.TOTP_ISSUER)

    # Generate backup codes
    backup_codes = [sc.token_hex(5).upper() for _ in range(8)]
    backup_hashes = json.dumps([hash_token(c) for c in backup_codes])

    result = await db.execute(
        select(TwoFactorSettings).where(TwoFactorSettings.user_id == current_user.user_id)
    )
    tfa = result.scalar_one_or_none()
    if tfa:
        tfa.secret_encrypted = secret
        tfa.backup_codes_hash = backup_hashes
        tfa.is_enabled = False  # Not enabled until verified
    else:
        tfa = TwoFactorSettings(
            user_id=current_user.user_id,
            secret_encrypted=secret,
            backup_codes_hash=backup_hashes,
            is_enabled=False,
        )
        db.add(tfa)
    await db.commit()

    return TFASetupResponse(secret=secret, qr_uri=qr_uri, backup_codes=backup_codes)


@router.post("/enable-2fa", response_model=MessageOut)
async def enable_2fa(
    body: SetupTFARequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    import pyotp

    result = await db.execute(
        select(TwoFactorSettings).where(TwoFactorSettings.user_id == current_user.user_id)
    )
    tfa = result.scalar_one_or_none()
    if not tfa or not tfa.secret_encrypted:
        raise HTTPException(status_code=400, detail="2FA not set up. Call /setup-2fa first.")

    totp = pyotp.TOTP(tfa.secret_encrypted)
    if not totp.verify(body.totp_code, valid_window=1):
        raise CredentialsException("Invalid verification code.")

    tfa.is_enabled = True
    await db.commit()
    return {"message": "Two-factor authentication enabled successfully."}


@router.post("/disable-2fa", response_model=MessageOut)
async def disable_2fa(
    body: DisableTFARequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    import pyotp

    if not verify_password(body.password, current_user.password_hash):
        raise CredentialsException("Incorrect password.")

    result = await db.execute(
        select(TwoFactorSettings).where(TwoFactorSettings.user_id == current_user.user_id)
    )
    tfa = result.scalar_one_or_none()
    if not tfa:
        raise HTTPException(status_code=400, detail="2FA not configured.")

    totp = pyotp.TOTP(tfa.secret_encrypted)
    if not totp.verify(body.totp_code, valid_window=1):
        raise CredentialsException("Invalid verification code.")

    tfa.is_enabled = False
    tfa.secret_encrypted = None
    await db.commit()
    return {"message": "Two-factor authentication disabled."}


# ─── HELPERS ──────────────────────────────────────────────────────────────────

async def _create_tokens_and_session(
    db: AsyncSession,
    user: User,
    request: Request,
    remember_me: bool,
) -> tuple[str, str]:
    access_minutes = settings.ACCESS_TOKEN_EXPIRE_MINUTES
    refresh_days = settings.REFRESH_TOKEN_EXPIRE_DAYS if remember_me else 1

    access_token = create_access_token({"sub": user.user_id, "role": user.role})
    refresh_token = create_refresh_token({"sub": user.user_id})

    token_hash = hash_token(access_token)
    ip = request.client.host if request.client else None
    ua = request.headers.get("User-Agent")

    session = UserSession(
        user_id=user.user_id,
        token_hash=token_hash,
        ip_address=ip,
        user_agent=ua,
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=access_minutes),
    )
    db.add(session)
    return access_token, refresh_token


async def _record_attempt(db: AsyncSession, identifier: str, ip: str, success: bool):
    attempt = LoginAttempt(identifier=identifier, ip_address=ip, success=success)
    db.add(attempt)
    await db.commit()
