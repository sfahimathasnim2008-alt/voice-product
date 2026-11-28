"""FastAPI entry point for OoruVoice's local development API."""

from __future__ import annotations

import os
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from backend.app.routes.ai import router as ai_router
from backend.app.routes.categories import router as categories_router
from backend.app.routes.dashboard import router as dashboard_router
from backend.app.routes.groups import router as groups_router
from backend.app.routes.reports import router as reports_router
from backend.app.portal_automator import (
    cancel_gov_portal_session,
    close_pending_portal_sessions,
    confirm_and_submit_gov_portal,
    prepare_and_autofill_gov_portal,
)

load_dotenv()


class GovPortalRequest(BaseModel):
    user_name: str = Field(min_length=1, max_length=160)
    mobile_number: str | None = Field(default=None, max_length=20)
    email: str | None = Field(default=None, max_length=254)
    category: str = Field(min_length=1, max_length=120)
    description: str = Field(min_length=1, max_length=4000)
    address_text: str = Field(default="", max_length=600)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    ooruvoice_id: str = Field(min_length=1, max_length=100)


class GovPortalResponse(BaseModel):
    status: str
    message: str
    ooruvoice_id: str | None = None
    gov_reference_id: str | None = None
    session_id: str | None = None
    filled_fields: list[str] = Field(default_factory=list)
    unmatched_fields: list[str] = Field(default_factory=list)
    missing_fields: list[str] = Field(default_factory=list)
    verification_required: str | None = None
    prepared_at: str | None = None
    confirmation_timestamp: str | None = None


app = FastAPI(title="OoruVoice Backend API", version="0.2.0")

allowed_origins_raw = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5500,http://127.0.0.1:5500,http://localhost:5173,http://127.0.0.1:5173",
)
allowed_origins = [
    origin.strip() for origin in allowed_origins_raw.split(",") if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(reports_router)
app.include_router(categories_router)
app.include_router(ai_router)
app.include_router(dashboard_router)
app.include_router(groups_router)


@app.get("/")
def read_root():
    return {
        "project": "OoruVoice",
        "message": "OoruVoice backend server is running.",
    }


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.post("/api/reports/gov-autofill", response_model=GovPortalResponse)
async def gov_portal_autofill(payload: GovPortalRequest) -> dict[str, Any]:
    """Prepare a visible portal session without clicking Submit."""
    return await prepare_and_autofill_gov_portal(payload.model_dump(exclude_none=True))


@app.post("/api/reports/{ooruvoice_id}/gov-confirm-submit", response_model=GovPortalResponse)
async def gov_portal_confirm_submit(ooruvoice_id: str) -> dict[str, Any]:
    """Continue only after the user's separate explicit approval request."""
    return await confirm_and_submit_gov_portal(ooruvoice_id)


@app.post("/api/reports/{ooruvoice_id}/gov-cancel", response_model=GovPortalResponse)
async def gov_portal_cancel(ooruvoice_id: str) -> dict[str, Any]:
    """Close a prepared portal session if the user declines submission."""
    return await cancel_gov_portal_session(ooruvoice_id)


@app.post("/api/reports/auto-file-gov", response_model=GovPortalResponse, include_in_schema=False)
async def legacy_auto_file_gov(payload: GovPortalRequest) -> dict[str, Any]:
    """Compatibility alias; now only prepares the page and never submits it."""
    return await prepare_and_autofill_gov_portal(payload.model_dump(exclude_none=True))


@app.on_event("shutdown")
async def shutdown_portal_sessions() -> None:
    await close_pending_portal_sessions()
