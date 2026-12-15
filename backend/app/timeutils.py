"""UTC helpers.

Every timestamp is stored as a *naive* UTC datetime and served with a trailing
"Z". SQLite has no real timezone type, so one convention on both sides avoids
the classic "off by the server offset" bug.
"""

from __future__ import annotations

from datetime import date, datetime, time, timedelta, timezone


def utcnow() -> datetime:
    """Now, as naive UTC (what the database stores)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def ensure_utc(value: datetime) -> datetime:
    """Treat a naive datetime as UTC and convert an aware one to UTC."""
    if value.tzinfo is None:
        return value
    return value.astimezone(timezone.utc).replace(tzinfo=None)


def iso_z(value: datetime) -> str:
    """Serialize as `2026-12-15T18:04:46Z`."""
    return ensure_utc(value).isoformat(timespec="seconds") + "Z"


def day_start(day: date) -> datetime:
    return datetime.combine(day, time.min)


def day_end(day: date) -> datetime:
    return datetime.combine(day, time.max)


def parse_date(value: str | None) -> date | None:
    if not value:
        return None
    return date.fromisoformat(value[:10])


def human_period(start: date, end: date) -> str:
    """`Apr 24, 2025` or `Apr 18, 2025 - Apr 24, 2025`."""
    if start == end:
        return f"{start:%b} {start.day}, {start.year}"
    return f"{start:%b} {start.day}, {start.year} - {end:%b} {end.day}, {end.year}"


def week_bounds(anchor: date) -> tuple[date, date]:
    """Monday..Sunday of the week that contains `anchor`."""
    start = anchor - timedelta(days=anchor.weekday())
    return start, start + timedelta(days=6)
