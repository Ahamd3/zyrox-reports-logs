"""Reports: generate a PDF for a real period, list them, download them, check mail setup."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import ReportDelivery, ReportFile
from app.reporting import generate_report, render_pdf
from app.schemas import (
    DeliveryOut,
    MailStatus,
    ReportFileOut,
    ReportGenerateRequest,
)

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("/mail-status", response_model=MailStatus)
def mail_status() -> MailStatus:
    """What the page shows so nobody assumes real email is going out."""
    ready = settings.mail_transport == "smtp" and bool(settings.smtp_host)
    if settings.mail_transport == "outbox":
        note = (
            "Local test mode: scheduled and manual emails are written to "
            f"{settings.mail_outbox_dir} as .eml files. Nothing leaves this machine."
        )
    elif ready:
        note = f"Live SMTP delivery through {settings.smtp_host}:{settings.smtp_port}."
    else:
        note = "MAIL_TRANSPORT=smtp but SMTP_HOST is empty, so sends will fail."
    return MailStatus(
        transport=settings.mail_transport,
        from_address=settings.mail_from,
        outbox_dir=str(settings.mail_outbox_dir),
        ready_for_real_mail=ready,
        note=note,
    )


@router.get("/deliveries", response_model=list[DeliveryOut])
def list_deliveries(
    limit: int = Query(default=10, ge=1, le=100), db: Session = Depends(get_db)
) -> list[DeliveryOut]:
    rows = db.scalars(
        select(ReportDelivery).order_by(ReportDelivery.created_at.desc()).limit(limit)
    ).all()
    return [DeliveryOut.model_validate(row) for row in rows]


@router.get("/recent", response_model=list[ReportFileOut])
def list_recent(
    limit: int = Query(default=20, ge=1, le=200), db: Session = Depends(get_db)
) -> list[ReportFileOut]:
    rows = db.scalars(
        select(ReportFile).order_by(ReportFile.generated_at.desc()).limit(limit)
    ).all()
    return [ReportFileOut.model_validate(row) for row in rows]


@router.post("/generate", response_model=ReportFileOut, status_code=201)
def generate(payload: ReportGenerateRequest, db: Session = Depends(get_db)) -> ReportFileOut:
    report = generate_report(
        db,
        report_type=payload.report_type,
        frequency=payload.frequency,
        period_start=payload.period_start,
        period_end=payload.period_end,
        requested_by=payload.requested_by,
    )
    return ReportFileOut.model_validate(report)


@router.get("/{report_id}/download")
def download(report_id: int, db: Session = Depends(get_db)) -> Response:
    """Serve the stored bytes, so the file is the one that was generated."""
    row = db.get(ReportFile, report_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Report not found")

    path = settings.report_dir / f"{row.id}-{row.filename}"
    if not path.exists():
        # Storage was cleaned; rebuild the same period instead of failing.
        settings.report_dir.mkdir(parents=True, exist_ok=True)
        path.write_bytes(
            render_pdf(db, row.report_type, row.period_start, row.period_end, row.generated_at)
        )
        row.storage_path = str(path)
        db.commit()

    return Response(
        content=path.read_bytes(),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{row.filename}"'},
    )
