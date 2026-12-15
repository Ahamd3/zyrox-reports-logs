"""Scheduled reports: list them, toggle them, edit them, or send one now."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import ReportFile, ScheduledReport
from app.reporting import next_run_after
from app.scheduler import run_schedule
from app.schemas import ReportFileOut, RunResult, ScheduledReportOut, ScheduledReportUpdate
from app.timeutils import utcnow

router = APIRouter(prefix="/reports/scheduled", tags=["scheduled reports"])


@router.get("", response_model=list[ScheduledReportOut])
def list_schedules(db: Session = Depends(get_db)) -> list[ScheduledReportOut]:
    rows = db.scalars(select(ScheduledReport).order_by(ScheduledReport.id)).all()
    return [ScheduledReportOut.model_validate(row) for row in rows]


@router.patch("/{schedule_id}", response_model=ScheduledReportOut)
def update_schedule(
    schedule_id: int, payload: ScheduledReportUpdate, db: Session = Depends(get_db)
) -> ScheduledReportOut:
    row = db.get(ScheduledReport, schedule_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Schedule not found")

    if payload.is_active is not None:
        row.is_active = payload.is_active
    if payload.recipients is not None:
        row.recipients = payload.recipients
    if payload.cadence is not None:
        row.cadence = payload.cadence
    if payload.hour is not None:
        row.hour = payload.hour
    if payload.minute is not None:
        row.minute = payload.minute

    # Any timing change moves the next fire time.
    row.next_run_at = next_run_after(
        row.cadence, row.hour, row.minute, row.weekday, utcnow()
    )
    db.commit()
    db.refresh(row)
    return ScheduledReportOut.model_validate(row)


@router.post("/{schedule_id}/run", response_model=RunResult)
def run_now(schedule_id: int, db: Session = Depends(get_db)) -> RunResult:
    """Generate and deliver this schedule immediately, without moving its timer."""
    row = db.get(ScheduledReport, schedule_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Schedule not found")
    delivery = run_schedule(db, row, advance=False)
    report = db.get(ReportFile, delivery.report_file_id)
    if report is None:
        raise HTTPException(status_code=500, detail="Report vanished after generation")
    return RunResult(
        report=ReportFileOut.model_validate(report),
        delivery=delivery,
    )
