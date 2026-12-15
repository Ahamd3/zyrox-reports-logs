"""Events: the rows behind the Events tab, plus the CSV export."""

from __future__ import annotations

import csv
import io
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Event
from app.schemas import EventOut, EventPage, EventSummary
from app.timeutils import day_end, day_start, human_period

router = APIRouter(prefix="/events", tags=["events"])

SEVERITY_ORDER = case((Event.severity == "low", 0), (Event.severity == "medium", 1), else_=2)
SORTABLE = {
    "occurred_at": Event.occurred_at,
    "severity": SEVERITY_ORDER,
    "source": Event.source,
    "message": Event.message,
}


def filtered(
    severity: str | None,
    source: str | None,
    search: str | None,
    date_from: date | None,
    date_to: date | None,
):
    stmt = select(Event)
    if severity and severity.lower() != "all":
        stmt = stmt.where(Event.severity == severity.lower())
    if source and source.lower() != "all":
        stmt = stmt.where(Event.source == source)
    if search:
        like = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Event.message.ilike(like),
                Event.source.ilike(like),
                Event.device.ilike(like),
                Event.details.ilike(like),
            )
        )
    if date_from:
        stmt = stmt.where(Event.occurred_at >= day_start(date_from))
    if date_to:
        stmt = stmt.where(Event.occurred_at <= day_end(date_to))
    return stmt


def ordered(stmt, sort_by: str, sort_dir: str):
    column = SORTABLE.get(sort_by, Event.occurred_at)
    if sort_dir == "asc":
        return stmt.order_by(column.asc(), Event.id.asc())
    return stmt.order_by(column.desc(), Event.id.desc())


@router.get("", response_model=EventPage)
def list_events(
    db: Session = Depends(get_db),
    severity: str | None = Query(default=None),
    source: str | None = Query(default=None),
    search: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    sort_by: str = Query(default="occurred_at"),
    sort_dir: str = Query(default="desc", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=5, ge=1, le=200),
) -> EventPage:
    stmt = filtered(severity, source, search, date_from, date_to)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(
        ordered(stmt, sort_by, sort_dir).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return EventPage(
        items=[EventOut.model_validate(row) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
        pages=max(1, (total + page_size - 1) // page_size),
    )


@router.get("/summary", response_model=EventSummary)
def summary(db: Session = Depends(get_db)) -> EventSummary:
    counts = dict(
        db.execute(select(Event.severity, func.count(Event.id)).group_by(Event.severity)).all()
    )
    sources = list(db.scalars(select(Event.source).distinct().order_by(Event.source)).all())
    devices = list(
        db.scalars(
            select(Event.device).distinct().where(Event.device != "").order_by(Event.device)
        ).all()
    )
    first, last = db.execute(select(func.min(Event.occurred_at), func.max(Event.occurred_at))).one()
    window = human_period(first.date(), last.date()) if first and last else "No events yet"
    return EventSummary(
        total=sum(counts.values()),
        high=counts.get("high", 0),
        medium=counts.get("medium", 0),
        low=counts.get("low", 0),
        sources=sources,
        devices=devices,
        window_label=window,
    )


@router.get("/export.csv")
def export_csv(
    db: Session = Depends(get_db),
    severity: str | None = Query(default=None),
    source: str | None = Query(default=None),
    search: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    sort_by: str = Query(default="occurred_at"),
    sort_dir: str = Query(default="desc", pattern="^(asc|desc)$"),
) -> StreamingResponse:
    """Every filter the table uses applies here too, so the file matches the screen."""
    rows = db.scalars(
        ordered(filtered(severity, source, search, date_from, date_to), sort_by, sort_dir)
    ).all()

    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\r\n")
    writer.writerow(
        ["Time (UTC)", "Severity", "Source", "Device", "Category", "Message", "Details", "Event ID"]
    )
    for row in rows:
        writer.writerow(
            [
                row.occurred_at.strftime("%Y-%m-%d %H:%M:%S"),
                row.severity.capitalize(),
                row.source,
                row.device,
                row.category,
                row.message,
                row.details,
                row.id,
            ]
        )
    body = "\ufeff" + buffer.getvalue()  # BOM so Excel opens UTF-8 correctly
    filename = f"zyrox_events_{rows[0].occurred_at:%Y%m%d}.csv" if rows else "zyrox_events.csv"
    return StreamingResponse(
        iter([body]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/{event_id}", response_model=EventOut)
def get_event(event_id: int, db: Session = Depends(get_db)) -> EventOut:
    event = db.get(Event, event_id)
    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")
    return EventOut.model_validate(event)
