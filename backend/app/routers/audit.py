"""Audit Log: who changed what on the network, and whether it was approved."""

from __future__ import annotations

import csv
import io
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AuditEntry
from app.schemas import AuditDecision, AuditOut, AuditPage, AuditSummary
from app.timeutils import day_end, day_start, utcnow

router = APIRouter(prefix="/audit", tags=["audit"])

SORTABLE = {
    "occurred_at": AuditEntry.occurred_at,
    "actor": AuditEntry.actor,
    "action": AuditEntry.action,
    "result": AuditEntry.result,
}


def filtered(
    result: str | None,
    actor: str | None,
    search: str | None,
    date_from: date | None,
    date_to: date | None,
):
    stmt = select(AuditEntry)
    if result and result.lower() != "all":
        stmt = stmt.where(AuditEntry.result == result.lower())
    if actor and actor.lower() != "all":
        stmt = stmt.where(AuditEntry.actor == actor)
    if search:
        like = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                AuditEntry.actor.ilike(like),
                AuditEntry.action.ilike(like),
                AuditEntry.target.ilike(like),
                AuditEntry.details.ilike(like),
                AuditEntry.ticket.ilike(like),
            )
        )
    if date_from:
        stmt = stmt.where(AuditEntry.occurred_at >= day_start(date_from))
    if date_to:
        stmt = stmt.where(AuditEntry.occurred_at <= day_end(date_to))
    return stmt


def ordered(stmt, sort_by: str, sort_dir: str):
    column = SORTABLE.get(sort_by, AuditEntry.occurred_at)
    if sort_dir == "asc":
        return stmt.order_by(column.asc(), AuditEntry.id.asc())
    return stmt.order_by(column.desc(), AuditEntry.id.desc())


@router.get("", response_model=AuditPage)
def list_entries(
    db: Session = Depends(get_db),
    result: str | None = Query(default=None),
    actor: str | None = Query(default=None),
    search: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    sort_by: str = Query(default="occurred_at"),
    sort_dir: str = Query(default="desc", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=5, ge=1, le=200),
) -> AuditPage:
    stmt = filtered(result, actor, search, date_from, date_to)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(
        ordered(stmt, sort_by, sort_dir).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return AuditPage(
        items=[AuditOut.model_validate(row) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
        pages=max(1, (total + page_size - 1) // page_size),
    )


@router.get("/summary", response_model=AuditSummary)
def summary(db: Session = Depends(get_db)) -> AuditSummary:
    counts = dict(
        db.execute(
            select(AuditEntry.result, func.count(AuditEntry.id)).group_by(AuditEntry.result)
        ).all()
    )
    actors = list(db.scalars(select(AuditEntry.actor).distinct().order_by(AuditEntry.actor)).all())
    return AuditSummary(
        total=sum(counts.values()),
        approved=counts.get("approved", 0),
        denied=counts.get("denied", 0),
        pending=counts.get("pending", 0),
        actors=actors,
    )


@router.post("/{entry_id}/decision", response_model=AuditOut)
def decide(entry_id: int, payload: AuditDecision, db: Session = Depends(get_db)) -> AuditOut:
    """Approve or deny a pending change. Reviewer and time are recorded."""
    entry = db.get(AuditEntry, entry_id)
    if entry is None:
        raise HTTPException(status_code=404, detail="Audit entry not found")
    if entry.result != "pending":
        raise HTTPException(status_code=409, detail=f"This entry is already {entry.result}.")
    entry.result = payload.result
    entry.approved_by = payload.approved_by
    entry.approved_at = utcnow()
    db.commit()
    db.refresh(entry)
    return AuditOut.model_validate(entry)


@router.get("/export.csv")
def export_csv(
    db: Session = Depends(get_db),
    result: str | None = Query(default=None),
    actor: str | None = Query(default=None),
    search: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    sort_by: str = Query(default="occurred_at"),
    sort_dir: str = Query(default="desc", pattern="^(asc|desc)$"),
) -> StreamingResponse:
    rows = db.scalars(
        ordered(filtered(result, actor, search, date_from, date_to), sort_by, sort_dir)
    ).all()
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\r\n")
    writer.writerow(
        [
            "Time (UTC)",
            "Actor",
            "Role",
            "Action",
            "Target",
            "Target type",
            "Result",
            "Approved by",
            "Approved at (UTC)",
            "Ticket",
            "Source IP",
            "Details",
        ]
    )
    for row in rows:
        writer.writerow(
            [
                row.occurred_at.strftime("%Y-%m-%d %H:%M:%S"),
                row.actor,
                row.actor_role,
                row.action,
                row.target,
                row.target_type,
                row.result.capitalize(),
                row.approved_by,
                row.approved_at.strftime("%Y-%m-%d %H:%M:%S") if row.approved_at else "",
                row.ticket,
                row.ip_address,
                row.details,
            ]
        )
    body = "\ufeff" + buffer.getvalue()
    return StreamingResponse(
        iter([body]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="zyrox_audit_log.csv"'},
    )
