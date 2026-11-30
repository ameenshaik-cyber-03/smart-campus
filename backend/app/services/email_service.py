"""
Smart Campus – Email Service
Sends password reset, verification, and notification emails.
"""
from app.core.config import settings
import logging

logger = logging.getLogger(__name__)

FRONTEND_URL = settings.FRONTEND_ORIGIN


async def send_password_reset_email(email: str, name: str, token: str):
    reset_link = f"{FRONTEND_URL}/reset-password?token={token}"
    subject = "Reset your Smart Campus password"
    body = f"""
    Hello {name},

    You requested a password reset for your Smart Campus account.

    Click the link below to reset your password (expires in 1 hour):
    {reset_link}

    If you did not request this, please ignore this email.
    Your password will not change.

    — Smart Campus Security Team
    """
    await _send_email(email, subject, body)


async def send_verification_email(email: str, name: str, token: str):
    verify_link = f"{FRONTEND_URL}/verify-email?token={token}"
    subject = "Verify your Smart Campus email"
    body = f"""
    Hello {name},

    Welcome to Smart Campus! Please verify your email address:
    {verify_link}

    This link expires in 24 hours.

    — Smart Campus Team
    """
    await _send_email(email, subject, body)


async def send_account_locked_email(email: str, name: str):
    subject = "Smart Campus – Account Temporarily Locked"
    body = f"""
    Hello {name},

    Your Smart Campus account has been temporarily locked due to multiple
    failed login attempts. It will unlock automatically after 30 minutes.

    If this was not you, please reset your password immediately.

    — Smart Campus Security Team
    """
    await _send_email(email, subject, body)


async def _send_email(to: str, subject: str, body: str):
    """Send email via SMTP. Falls back to logging in development."""
    if not settings.SMTP_USER or not settings.SMTP_PASSWORD:
        logger.info(f"[EMAIL - dev mode] To: {to} | Subject: {subject}\n{body}")
        return
    try:
        import smtplib
        from email.mime.text import MIMEText
        from email.mime.multipart import MIMEMultipart

        msg = MIMEMultipart("alternative")
        msg["From"] = f"{settings.EMAIL_FROM_NAME} <{settings.EMAIL_FROM}>"
        msg["To"] = to
        msg["Subject"] = subject
        msg.attach(MIMEText(body, "plain"))

        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
            server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.sendmail(settings.EMAIL_FROM, to, msg.as_string())
    except Exception as e:
        logger.error(f"Failed to send email to {to}: {e}")
