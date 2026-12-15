"""Pydantic v2 schemas: the exact shapes the React app receives."""

from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_serializer, model_validator

from app.timeutils import iso_z


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# --- events -----------------------------------------------------------------


class EventOut(ORMModel):
    id: int
    occurred_at: datetime
    severity: str
    source: str
    device: str = ""
    category: str = ""
    message: str
    details: str = ""

    @field_serializer("occurred_at")
    def _occurred_at(self, value: datetime) -> str:
        return iso_z(value)


class EventPage(BaseModel):
    items: list[EventOut]
    total: int
    page: int
    page_size: int
    pages: int


class EventSummary(BaseModel):
    total: int
    high: int
    medium: int
    low: int
    sources: list[str]
    devices: list[str]
    window_label: str


# --- audit log --------------------------------------------------------------


class AuditOut(ORMModel):
    id: int
    occurred_at: datetime
    actor: str
    actor_role: str = ""
    action: str
    target: str
    target_type: str = ""
    result: str
    approved_by: str = ""
    approved_at: datetime | None = None
    ticket: str = ""
    ip_address: str = ""
    details: str = ""

    @field_serializer("occurred_at")
    def _occurred_at(self, value: datetime) -> str:
        return iso_z(value)

    @field_serializer("approved_at")
    def _approved_at(self, value: datetime | None) -> str | None:
        return iso_z(value) if value else None


class AuditPage(BaseModel):
    items: list[AuditOut]
    total: int
    page: int
    page_size: int
    pages: int


class AuditSummary(BaseModel):
    total: int
    approved: int
    denied: int
    pending: int
    actors: list[str]


class AuditDecision(BaseModel):
    result: str = Field(pattern="^(approved|denied)$")
    approved_by: str = Field(min_length=1, max_length=120)


# --- reports ----------------------------------------------------------------


class ReportFileOut(ORMModel):
    id: int
    filename: str
    report_type: str
    frequency: str
    period_start: date
    period_end: date
    period_label: str
    generated_at: datetime
    size_bytes: int
    status: str
    delivered_to: str = ""

    @field_serializer("generated_at")
    def _generated_at(self, value: datetime) -> str:
        return iso_z(value)


class ReportGenerateRequest(BaseModel):
    frequency: str = Field(default="daily", pattern="^(daily|weekly|custom)$")
    report_type: str = Field(default="Network Summary", max_length=80)
    period_start: date
    period_end: date
    requested_by: str = Field(default="admin@zyrox.io", max_length=120)

    @model_validator(mode="after")
    def _check_range(self) -> "ReportGenerateRequest":
        if self.period_end < self.period_start:
            raise ValueError("period_end must be on or after period_start")
        if (self.period_end - self.period_start).days > 366:
            raise ValueError("A report can cover at most 366 days")
        return self


class ScheduledReportOut(ORMModel):
    id: int
    name: str
    report_type: str
    cadence: str
    hour: int
    minute: int
    weekday: int
    recipients: str
    is_active: bool
    last_run_at: datetime | None = None
    next_run_at: datetime | None = None

    @field_serializer("last_run_at", "next_run_at")
    def _stamp(self, value: datetime | None) -> str | None:
        return iso_z(value) if value else None


class ScheduledReportUpdate(BaseModel):
    is_active: bool | None = None
    recipients: str | None = Field(default=None, max_length=255)
    hour: int | None = Field(default=None, ge=0, le=23)
    minute: int | None = Field(default=None, ge=0, le=59)
    cadence: str | None = Field(default=None, pattern="^(daily|weekly|monthly)$")


class DeliveryOut(ORMModel):
    id: int
    scheduled_report_id: int | None
    report_file_id: int
    transport: str
    recipients: str
    status: str
    detail: str = ""
    error: str = ""
    created_at: datetime

    @field_serializer("created_at")
    def _created_at(self, value: datetime) -> str:
        return iso_z(value)


class RunResult(BaseModel):
    report: ReportFileOut
    delivery: DeliveryOut


class MailStatus(BaseModel):
    """What the UI shows so nobody assumes real email is going out."""

    transport: str
    from_address: str
    outbox_dir: str
    ready_for_real_mail: bool
    note: str


class HealthOut(BaseModel):
    status: str
    app: str
    environment: str
    database: str
    mail_transport: str
    scheduler_enabled: bool
    time: datetime

    @field_serializer("time")
    def _time(self, value: datetime) -> str:
        return iso_z(value)
