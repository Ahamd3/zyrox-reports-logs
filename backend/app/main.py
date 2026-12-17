"""FastAPI entry point for the ZYROX Reports & Logs backend.

Run it with:  uvicorn app.main:app --reload --port 8000
Docs:         http://127.0.0.1:8000/docs
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.config import settings
from app.database import engine
from app.routers import audit, events, reports, schedules
from app.scheduler import scheduler
from app.schemas import HealthOut
from app.timeutils import utcnow

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(app: FastAPI):
    scheduler.start()
    try:
        yield
    finally:
        scheduler.stop()
        engine.dispose()


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Backend for the ZYROX NetMind AI Reports & Logs screen.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_origin_regex=settings.cors_origin_regex or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

app.include_router(events.router, prefix=settings.api_prefix)
app.include_router(audit.router, prefix=settings.api_prefix)
app.include_router(schedules.router, prefix=settings.api_prefix)
app.include_router(reports.router, prefix=settings.api_prefix)


@app.get("/api/health", response_model=HealthOut, tags=["health"])
def health() -> HealthOut:
    database = "ok"
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except Exception as exc:  # pragma: no cover - only when the DB is missing
        database = f"error: {exc.__class__.__name__}"
    return HealthOut(
        status="ok" if database == "ok" else "degraded",
        app=settings.app_name,
        environment=settings.environment,
        database=database,
        mail_transport=settings.mail_transport,
        scheduler_enabled=settings.scheduler_enabled,
        time=utcnow(),
    )


@app.get("/", tags=["health"])
def root() -> dict[str, str]:
    return {"app": settings.app_name, "docs": "/docs", "health": "/api/health"}
