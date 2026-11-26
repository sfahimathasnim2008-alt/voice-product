from uuid import uuid4
from fastapi import APIRouter, HTTPException
from backend.app.schemas import ReportCreate, ReportResponse

router = APIRouter(prefix="/api/reports", tags=["reports"])

# Temporary in-memory list until PostgreSQL is connected in the next backend step.
REPORTS_STORE: list[ReportResponse] = []


@router.post("", response_model=ReportResponse, status_code=201)
def create_report(payload: ReportCreate):
    report = ReportResponse(
        id=f"RPT-{uuid4().hex[:8].upper()}",
        status="submitted",
        **payload.model_dump(),
    )
    REPORTS_STORE.append(report)
    return report


@router.get("", response_model=list[ReportResponse])
def list_reports():
    return REPORTS_STORE


@router.get("/{report_id}", response_model=ReportResponse)
def get_report(report_id: str):
    for report in REPORTS_STORE:
        if report.id == report_id:
            return report
    raise HTTPException(status_code=404, detail="Report not found")
