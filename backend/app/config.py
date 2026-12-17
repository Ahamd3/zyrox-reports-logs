"""Application settings, read from `backend/.env` with python-dotenv."""

from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / ".env")


def _as_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _as_list(name: str, default: tuple[str, ...]) -> tuple[str, ...]:
    raw = os.getenv(name)
    if not raw:
        return default
    return tuple(item.strip() for item in raw.split(",") if item.strip())


def _as_int(name: str, default: int) -> int:
    raw = os.getenv(name)
    if not raw:
        return default
    try:
        return int(raw)
    except ValueError:
        return default


def _resolve_path(raw: str) -> Path:
    path = Path(raw)
    return path if path.is_absolute() else (BASE_DIR / path).resolve()


def _resolve_sqlite_url(url: str) -> str:
    """Make a relative sqlite path absolute so the API works from any cwd."""
    prefix = "sqlite:///"
    if not url.startswith(prefix):
        return url
    path = url[len(prefix) :]
    if path.startswith(":memory:") or path.startswith("/"):
        return url
    return f"{prefix}{(BASE_DIR / path).resolve()}"


@dataclass(frozen=True)
class Settings:
    app_name: str = os.getenv("APP_NAME", "ZYROX NetMind API")
    environment: str = os.getenv("ENVIRONMENT", "development")
    api_prefix: str = os.getenv("API_PREFIX", "/api")
    database_url: str = _resolve_sqlite_url(os.getenv("DATABASE_URL", "sqlite:///./app.db"))
    cors_origins: tuple[str, ...] = _as_list(
        "CORS_ORIGINS",
        (
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:4173",
            "http://127.0.0.1:4173",
        ),
    )
    # Origins on the local network (a phone or a teammate's machine on the same
    # Wi-Fi) are allowed by pattern, so LAN mode works without editing .env on
    # every machine. Demo setting: it trusts every device on that network, so
    # tighten it (or empty it) before the API is exposed beyond it.
    cors_origin_regex: str = os.getenv(
        "CORS_ORIGIN_REGEX",
        r"^https?://("
        r"localhost|127\.0\.0\.1|\[::1\]"
        r"|10\.\d{1,3}\.\d{1,3}\.\d{1,3}"
        r"|192\.168\.\d{1,3}\.\d{1,3}"
        r"|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}"
        r")(?::\d{1,5})?$",
    )

    mail_transport: str = os.getenv("MAIL_TRANSPORT", "outbox").strip().lower()
    mail_from: str = os.getenv("MAIL_FROM", "reports@zyrox.local")
    mail_outbox_dir: Path = _resolve_path(os.getenv("MAIL_OUTBOX_DIR", "./outbox"))
    smtp_host: str = os.getenv("SMTP_HOST", "")
    smtp_port: int = _as_int("SMTP_PORT", 587)
    smtp_user: str = os.getenv("SMTP_USER", "")
    smtp_password: str = os.getenv("SMTP_PASSWORD", "")
    smtp_starttls: bool = _as_bool("SMTP_STARTTLS", True)

    storage_dir: Path = _resolve_path(os.getenv("STORAGE_DIR", "./storage"))
    scheduler_enabled: bool = _as_bool("SCHEDULER_ENABLED", True)
    scheduler_poll_seconds: int = _as_int("SCHEDULER_POLL_SECONDS", 30)
    debug: bool = _as_bool("DEBUG", True)

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")

    @property
    def report_dir(self) -> Path:
        return self.storage_dir / "reports"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
