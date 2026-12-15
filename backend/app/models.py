"""Database models for the Reports & Logs screen.

Five tables, one per thing the page needs:

  events             the Events tab and the CSV export
  audit_log          the Audit Log tab (who did what, and was it approved)
  report_files       every generated PDF, kept so a download is the same file
  scheduled_reports  the Scheduled Reports card and the background scheduler
  report_deliveries  one row per email attempt, so delivery is auditable
"""

from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import Boolean, Date, DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.timeutils import utcnow


class Event(Base):
    """One row of the events table: what happened, when, where, how bad."""

    __tablename__ = "events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    occurred_at: Mapped[datetime] = mapped_column(DateTime, index=True)
    severity: Mapped[str] = mapped_column(String(16), index=True)  # high | medium | low
    source: Mapped[str] = mapped_column(String(120), index=True)  # where it came from
    device: Mapped[str] = mapped_column(String(120), default="")  # the device it concerns
    category: Mapped[str] = mapped_column(String(48), default="network")
    message: Mapped[str] = mapped_column(String(255))
    details: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class AuditEntry(Base):
    """An administrative action on the network, and whether it was approved.

    `result` is the approval state: pending / approved / denied. A pending row
    is a change someone asked for that still needs a second person, which is
    what the Review button in the Audit Log tab writes to.
    """

    __tablename__ = "audit_log"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    occurred_at: Mapped[datetime] = mapped_column(DateTime, index=True)
    actor: Mapped[str] = mapped_column(String(120), index=True)  # who did it
    actor_role: Mapped[str] = mapped_column(String(64), default="")
    action: Mapped[str] = mapped_column(String(120))  # what they did
    target: Mapped[str] = mapped_column(String(160))  # on what
    target_type: Mapped[str] = mapped_column(String(48), default="device")
    result: Mapped[str] = mapped_column(String(16), index=True, default="pending")
    approved_by: Mapped[str] = mapped_column(String(120), default="")
    approved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    ticket: Mapped[str] = mapped_column(String(40), default="")
    ip_address: Mapped[str] = mapped_column(String(64), default="")
    details: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class ReportFile(Base):
    """A generated report. The PDF bytes live on disk in `storage_path`."""

    __tablename__ = "report_files"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    filename: Mapped[str] = mapped_column(String(200))
    report_type: Mapped[str] = mapped_column(String(80), default="Network Summary")
    frequency: Mapped[str] = mapped_column(String(16), default="daily")  # daily | weekly | custom
    period_start: Mapped[date] = mapped_column(Date)
    period_end: Mapped[date] = mapped_column(Date)
    period_label: Mapped[str] = mapped_column(String(80), default="")
    generated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)
    size_bytes: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String(24), default="ready")
    storage_path: Mapped[str] = mapped_column(String(300), default="")
    requested_by: Mapped[str] = mapped_column(String(120), default="manual")
    delivered_to: Mapped[str] = mapped_column(String(255), default="")


class ScheduledReport(Base):
    """A recurring report: when it runs, who gets it, and what it contains."""

    __tablename__ = "scheduled_reports"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    report_type: Mapped[str] = mapped_column(String(80), default="Network Summary")
    cadence: Mapped[str] = mapped_column(String(16), default="daily")  # daily | weekly | monthly
    hour: Mapped[int] = mapped_column(Integer, default=8)
    minute: Mapped[int] = mapped_column(Integer, default=0)
    weekday: Mapped[int] = mapped_column(Integer, default=0)  # 0 = Monday (weekly only)
    recipients: Mapped[str] = mapped_column(String(255), default="")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    last_run_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    next_run_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class ReportDelivery(Base):
    """One attempt to email a report: transport, recipient, result."""

    __tablename__ = "report_deliveries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    scheduled_report_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    report_file_id: Mapped[int] = mapped_column(Integer)
    transport: Mapped[str] = mapped_column(String(16), default="outbox")
    recipients: Mapped[str] = mapped_column(String(255), default="")
    status: Mapped[str] = mapped_column(String(16), default="outbox")  # sent | outbox | failed
    detail: Mapped[str] = mapped_column(String(300), default="")  # outbox file path, or why it failed
    error: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)
