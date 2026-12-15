"""Report building: real numbers for a real date range, then a real PDF file.

Every report is generated from the same two tables the page shows (events and
audit_log) filtered to the requested period, so a "Security Report for last
week" contains last week's numbers and not today's.
"""

from __future__ import annotations

import re
from datetime import date, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import settings
from app.mailer import send_report_mail
from app.models import AuditEntry, Event, ReportDelivery, ReportFile
from app.pdf import build_report_pdf
from app.timeutils import day_end, day_start, human_period, utcnow

REPORT_TYPES = ("Network Summary", "Security Report", "Performance Report", "Audit Log")


def _slug(text: str) -> str:
    return re.sub(r"[^A-Za-z0-9]+", "_", text).strip("_")


def _counts(db: Session, start: datetime, end: datetime) -> dict[str, int]:
    rows = db.execute(
        select(Event.severity, func.count(Event.id))
        .where(Event.occurred_at >= start, Event.occurred_at <= end)
        .group_by(Event.severity)
    ).all()
    return {severity: count for severity, count in rows}


def _top_sources(db: Session, start: datetime, end: datetime, limit: int = 5):
    return db.execute(
        select(Event.source, func.count(Event.id).label("n"))
        .where(Event.occurred_at >= start, Event.occurred_at <= end)
        .group_by(Event.source)
        .order_by(func.count(Event.id).desc())
        .limit(limit)
    ).all()


def _audit_counts(db: Session, start: datetime, end: datetime) -> dict[str, int]:
    rows = db.execute(
        select(AuditEntry.result, func.count(AuditEntry.id))
        .where(AuditEntry.occurred_at >= start, AuditEntry.occurred_at <= end)
        .group_by(AuditEntry.result)
    ).all()
    return {result: count for result, count in rows}


def build_sections(
    db: Session,
    report_type: str,
    period_start: date,
    period_end: date,
) -> list[tuple[str, list[str]]]:
    """The text of the report, as (heading, lines) pairs the PDF writer renders."""
    start, end = day_start(period_start), day_end(period_end)
    counts = _counts(db, start, end)
    total = sum(counts.values())
    audit = _audit_counts(db, start, end)
    period_label = human_period(period_start, period_end)
    sections: list[tuple[str, list[str]]] = []

    severity_filter: tuple[str, ...] = ("high", "medium", "low")
    if report_type == "Security Report":
        severity_filter = ("high", "medium")
    elif report_type == "Performance Report":
        severity_filter = ("medium", "low")

    summary = [
        f"Period covered: {period_label}",
        f"Report type: {report_type}",
        f"Total events in period: {total}",
        f"High: {counts.get('high', 0)}    Medium: {counts.get('medium', 0)}    Low: {counts.get('low', 0)}",
        f"Audit entries in period: {sum(audit.values())} "
        f"(approved {audit.get('approved', 0)}, denied {audit.get('denied', 0)}, "
        f"pending {audit.get('pending', 0)})",
    ]
    if report_type == "Audit Log":
        summary[2] = f"Events in period (context only): {total}"
    sections.append(("1. Summary", summary))

    if report_type != "Audit Log":
        top = _top_sources(db, start, end)
        sections.append(
            (
                "2. Events by source",
                [f"{source} - {count} event(s)" for source, count in top]
                or ["No events in this period."],
            )
        )

        rows = db.scalars(
            select(Event)
            .where(Event.occurred_at >= start, Event.occurred_at <= end)
            .where(Event.severity.in_(severity_filter))
            .order_by(Event.occurred_at.desc())
            .limit(30)
        ).all()
        lines = [
            f"{row.occurred_at:%Y-%m-%d %H:%M:%S} | {row.severity.upper()} | "
            f"{row.source} | {row.message}"
            for row in rows
        ]
        sections.append((f"3. Events in scope ({'/'.join(severity_filter)})", lines or ["No events in this period."]))
    else:
        rows = db.scalars(
            select(AuditEntry)
            .where(AuditEntry.occurred_at >= start, AuditEntry.occurred_at <= end)
            .order_by(AuditEntry.occurred_at.desc())
            .limit(30)
        ).all()
        lines = [
            f"{row.occurred_at:%Y-%m-%d %H:%M} | {row.result.upper()} | {row.actor} | "
            f"{row.action} on {row.target}"
            for row in rows
        ]
        sections.append(("2. Audit entries", lines or ["No audit entries in this period."]))

    if report_type in ("Network Summary", "Security Report"):
        rows = db.scalars(
            select(AuditEntry)
            .where(AuditEntry.occurred_at >= start, AuditEntry.occurred_at <= end)
            .where(AuditEntry.result != "approved")
            .order_by(AuditEntry.occurred_at.desc())
            .limit(12)
        ).all()
        lines = [
            f"{row.occurred_at:%Y-%m-%d %H:%M} | {row.result.upper()} | {row.actor} | "
            f"{row.action} on {row.target}"
            for row in rows
        ]
        sections.append(("4. Changes needing attention", lines or ["Nothing pending or denied."]))

    sections.append(
        (
            "Notes",
            [
                "Generated by the ZYROX NetMind AI reporting service.",
                "Figures are read from the events and audit_log tables for the period above.",
            ],
        )
    )
    return sections


def render_pdf(
    db: Session, report_type: str, period_start: date, period_end: date, generated_at: datetime | None = None
) -> bytes:
    stamp = generated_at or utcnow()
    return build_report_pdf(
        title=f"ZYROX {report_type}",
        subtitle=(
            f"{report_type}  |  Period: {human_period(period_start, period_end)}  "
            f"|  Generated: {stamp:%Y-%m-%d %H:%M} UTC"
        ),
        sections=build_sections(db, report_type, period_start, period_end),
        footer="ZYROX NetMind AI - AI-Powered Network Management - CONFIDENTIAL",
        generated_at=stamp,
    )


def generate_report(
    db: Session,
    report_type: str,
    frequency: str,
    period_start: date,
    period_end: date,
    requested_by: str = "manual",
) -> ReportFile:
    """Build the PDF, store the bytes on disk, and record the row."""
    now = utcnow()
    pdf_bytes = render_pdf(db, report_type, period_start, period_end, now)

    label = human_period(period_start, period_end)
    filename = f"{_slug(report_type)}_{period_start:%Y-%m-%d}"
    if period_end != period_start:
        filename += f"_to_{period_end:%Y-%m-%d}"
    filename += ".pdf"

    row = ReportFile(
        filename=filename,
        report_type=report_type,
        frequency=frequency,
        period_start=period_start,
        period_end=period_end,
        period_label=label,
        generated_at=now,
        size_bytes=len(pdf_bytes),
        status="ready",
        requested_by=requested_by,
    )
    db.add(row)
    db.flush()  # assign the id so the file name can carry it

    settings.report_dir.mkdir(parents=True, exist_ok=True)
    path = settings.report_dir / f"{row.id}-{filename}"
    path.write_bytes(pdf_bytes)
    row.storage_path = str(path)
    db.commit()
    db.refresh(row)
    return row


def deliver(
    db: Session,
    report: ReportFile,
    recipients: list[str],
    scheduled_report_id: int | None = None,
) -> ReportDelivery:
    """Email one report and record exactly what happened."""
    path = settings.report_dir / f"{report.id}-{report.filename}"
    pdf_bytes = path.read_bytes() if path.exists() else b""
    subject = f"ZYROX {report.report_type} - {report.period_label}"
    body = (
        f"Your {report.report_type} for {report.period_label} is attached.\n\n"
        f"File: {report.filename}\n"
        f"Generated: {report.generated_at:%Y-%m-%d %H:%M} UTC\n"
        f"Requested by: {report.requested_by}\n"
    )
    status, detail = send_report_mail(subject, recipients, body, pdf_bytes, report.filename)

    delivery = ReportDelivery(
        scheduled_report_id=scheduled_report_id,
        report_file_id=report.id,
        transport=settings.mail_transport,
        recipients=", ".join(recipients),
        status=status,
        detail=detail,
        error=detail if status == "failed" else "",
    )
    db.add(delivery)
    if status != "failed":
        report.delivered_to = ", ".join(recipients)
    db.commit()
    db.refresh(delivery)
    return delivery


def natural_window(cadence: str, anchor: date) -> tuple[date, date]:
    """The period a recurring report covers when it fires.

    daily   -> the previous day
    weekly  -> the previous Monday..Sunday
    monthly -> the previous calendar month
    """
    if cadence == "daily":
        previous = anchor - timedelta(days=1)
        return previous, previous
    if cadence == "weekly":
        start = anchor - timedelta(days=anchor.weekday() + 7)
        return start, start + timedelta(days=6)
    first_of_this_month = anchor.replace(day=1)
    last_month_end = first_of_this_month - timedelta(days=1)
    return last_month_end.replace(day=1), last_month_end


def next_run_after(
    cadence: str, hour: int, minute: int, weekday: int, after: datetime
) -> datetime:
    """The next moment this schedule should fire, strictly after `after`."""
    candidate = after.replace(hour=hour, minute=minute, second=0, microsecond=0)
    if cadence == "daily":
        if candidate <= after:
            candidate += timedelta(days=1)
        return candidate
    if cadence == "weekly":
        delta = (weekday - candidate.weekday()) % 7
        candidate += timedelta(days=delta)
        if candidate <= after:
            candidate += timedelta(days=7)
        return candidate
    # monthly: the 1st of the next month at hour:minute
    first = candidate.replace(day=1)
    if candidate <= after:
        year, month = (first.year + 1, 1) if first.month == 12 else (first.year, first.month + 1)
        return first.replace(year=year, month=month)
    return first
