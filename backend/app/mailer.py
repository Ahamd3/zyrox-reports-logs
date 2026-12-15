"""Report delivery.

Two transports, chosen by `MAIL_TRANSPORT` in `.env`:

  outbox  LOCAL TEST ONLY. The message (PDF attached, base64) is written to
          `backend/outbox/*.eml` and nothing leaves the machine. Open the file
          in any mail client to read exactly what would have been sent.
  smtp    Real delivery through smtplib, using SMTP_HOST / SMTP_PORT / ...
          Until those are filled in, this returns ("failed", reason) instead of
          pretending the mail went out.

The return value is (status, detail) where status is sent / outbox / failed.
"""

from __future__ import annotations

import smtplib
from email.message import EmailMessage
from email.utils import format_datetime
from datetime import datetime, timezone
from pathlib import Path

from app.config import settings


def build_message(
    subject: str,
    recipients: list[str],
    body_text: str,
    pdf_bytes: bytes | None,
    filename: str | None,
) -> EmailMessage:
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = settings.mail_from
    message["To"] = ", ".join(recipients)
    message["Date"] = format_datetime(datetime.now(timezone.utc))
    message.set_content(body_text)
    if pdf_bytes and filename:
        message.add_attachment(
            pdf_bytes, maintype="application", subtype="pdf", filename=filename
        )
    return message


def _outbox_dir() -> Path:
    path = settings.mail_outbox_dir
    path.mkdir(parents=True, exist_ok=True)
    return path


def send_report_mail(
    subject: str,
    recipients: list[str],
    body_text: str,
    pdf_bytes: bytes | None = None,
    filename: str | None = None,
) -> tuple[str, str]:
    """Send (or locally capture) one report email. Returns (status, detail)."""
    if not recipients:
        return "failed", "No recipients configured for this schedule."

    message = build_message(subject, recipients, body_text, pdf_bytes, filename)

    if settings.mail_transport == "outbox":
        stamp = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
        safe_name = (filename or "report").replace("/", "_")
        path = _outbox_dir() / f"{stamp}-{safe_name}.eml"
        path.write_bytes(bytes(message))
        return "outbox", str(path)

    if settings.mail_transport == "smtp":
        if not settings.smtp_host:
            return "failed", "SMTP_HOST is not set in backend/.env."
        try:
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as smtp:
                smtp.ehlo()
                if settings.smtp_starttls:
                    smtp.starttls()
                    smtp.ehlo()
                if settings.smtp_user:
                    smtp.login(settings.smtp_user, settings.smtp_password)
                smtp.send_message(message)
            return "sent", ""
        except Exception as exc:  # noqa: BLE001 - the reason goes to the delivery row
            return "failed", f"{exc.__class__.__name__}: {exc}"

    return "failed", f"Unknown MAIL_TRANSPORT '{settings.mail_transport}'."
