"""Background scheduler: turns active schedules into emailed PDFs.

One thread inside the API process, polling every `SCHEDULER_POLL_SECONDS`. It is
deliberately small: no Celery, no Redis, nothing else to install.

Production note: with `uvicorn --workers N` every worker would start its own
scheduler and mail each report N times. Run the API with one worker, or move
`tick()` into a separate process or cron job.
"""

from __future__ import annotations

import logging
import threading

from sqlalchemy import select

from app.config import settings
from app.database import SessionLocal
from app.models import ReportDelivery, ScheduledReport
from app.reporting import deliver, generate_report, natural_window, next_run_after
from app.timeutils import utcnow

log = logging.getLogger("zyrox.scheduler")


def run_schedule(db, schedule: ScheduledReport, advance: bool = False) -> ReportDelivery:
    """Generate the report for this schedule's natural period and email it."""
    today = utcnow().date()
    start, end = natural_window(schedule.cadence, today)
    report = generate_report(
        db,
        report_type=schedule.report_type,
        frequency=schedule.cadence,
        period_start=start,
        period_end=end,
        requested_by=f"schedule:{schedule.name}",
    )
    recipients = [item.strip() for item in schedule.recipients.split(",") if item.strip()]
    delivery = deliver(db, report, recipients, scheduled_report_id=schedule.id)
    if advance:
        now = utcnow()
        schedule.last_run_at = now
        schedule.next_run_at = next_run_after(
            schedule.cadence, schedule.hour, schedule.minute, schedule.weekday, now
        )
        db.commit()
    return delivery


class ReportScheduler:
    def __init__(self) -> None:
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    def start(self) -> None:
        if not settings.scheduler_enabled or self._thread is not None:
            return
        self._thread = threading.Thread(target=self._loop, name="zyrox-scheduler", daemon=True)
        self._thread.start()
        log.info("scheduler started, polling every %ss", settings.scheduler_poll_seconds)

    def stop(self) -> None:
        self._stop.set()
        if self._thread is not None:
            self._thread.join(timeout=5)
            self._thread = None

    def _loop(self) -> None:
        while not self._stop.wait(max(5, settings.scheduler_poll_seconds)):
            try:
                self.tick()
            except Exception:  # noqa: BLE001 - a bad tick must not kill the thread
                log.exception("scheduler tick failed")

    def tick(self) -> list[ReportDelivery]:
        """Run every schedule that is due right now."""
        done: list[ReportDelivery] = []
        now = utcnow()
        with SessionLocal() as db:
            due = db.scalars(
                select(ScheduledReport)
                .where(ScheduledReport.is_active.is_(True))
                .where(ScheduledReport.next_run_at.is_not(None))
                .where(ScheduledReport.next_run_at <= now)
                .order_by(ScheduledReport.next_run_at)
            ).all()
            for schedule in due:
                done.append(run_schedule(db, schedule, advance=True))
        return done


scheduler = ReportScheduler()
