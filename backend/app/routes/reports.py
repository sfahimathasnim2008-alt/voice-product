from uuid import uuid4
from fastapi import APIRouter, HTTPException, Query
from backend.app.db import get_connection
from backend.app.schemas import (
    ReportCreate,
    ReportResponse,
    StatusUpdateCreate,
    StatusUpdateItem,
)

router = APIRouter(prefix="/api/reports", tags=["reports"])

ALLOWED_STATUSES = {"submitted", "under_review", "noted", "resolved", "closed"}


def _fetch_status_history(cur, report_id: str) -> list[StatusUpdateItem]:
    cur.execute(
        """
        SELECT id, status, note, updated_by, updated_at
        FROM status_updates
        WHERE report_id = %s
        ORDER BY updated_at ASC, id ASC
        """,
        (report_id,),
    )
    return [
        StatusUpdateItem(
            id=row[0],
            status=row[1],
            note=row[2],
            updated_by=row[3],
            updated_at=row[4].isoformat(),
        )
        for row in cur.fetchall()
    ]


@router.post("", response_model=ReportResponse, status_code=201)
def create_report(payload: ReportCreate):
    if not payload.location_confirmed:
        raise HTTPException(status_code=400, detail="Confirm the report location before submitting.")
    if not payload.description.strip():
        raise HTTPException(status_code=400, detail="Description cannot be blank.")
    if not payload.location_text.strip():
        raise HTTPException(status_code=400, detail="Location text cannot be blank.")

    report_id = f"RPT-{uuid4().hex[:8].upper()}"
    status = "submitted"

    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id FROM categories WHERE slug = %s",
                (payload.category,),
            )
            cat_row = cur.fetchone()
            if not cat_row:
                cur.execute("SELECT id FROM categories WHERE slug = 'other'")
                cat_row = cur.fetchone()
            category_id = cat_row[0] if cat_row else None

            cur.execute(
                """
                INSERT INTO locations (address_text, latitude, longitude, user_confirmed)
                VALUES (%s, %s, %s, %s)
                RETURNING id
                """,
                (
                    payload.location_text,
                    payload.latitude,
                    payload.longitude,
                    payload.location_confirmed,
                ),
            )
            location_id = cur.fetchone()[0]

            cur.execute(
                """
                INSERT INTO reports (id, category_id, location_id, language, description, status)
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (
                    report_id,
                    category_id,
                    location_id,
                    payload.language,
                    payload.description,
                    status,
                ),
            )

            cur.execute(
                """
                INSERT INTO status_updates (report_id, status, note, updated_by)
                VALUES (%s, %s, %s, %s)
                """,
                (report_id, status, "Report submitted by user", "system"),
            )
            history = _fetch_status_history(cur, report_id)
        conn.commit()

    return ReportResponse(
        id=report_id,
        status=status,
        status_history=history,
        **payload.model_dump(),
    )


@router.get("", response_model=list[ReportResponse])
def list_reports(
    category: str | None = None,
    status: str | None = None,
    language: str | None = None,
    search: str | None = None,
):
    if status is not None and status not in ALLOWED_STATUSES:
        raise HTTPException(status_code=422, detail=f"Invalid status. Allowed: {sorted(ALLOWED_STATUSES)}")
    clauses = []
    params = []
    if category is not None:
        clauses.append("c.slug = %s")
        params.append(category)
    if status is not None:
        clauses.append("r.status = %s")
        params.append(status)
    if language is not None:
        clauses.append("r.language = %s")
        params.append(language)
    if search is not None:
        clauses.append("(r.description ILIKE %s OR l.address_text ILIKE %s)")
        params.extend([f"%{search}%", f"%{search}%"])
    where_sql = " WHERE " + " AND ".join(clauses) if clauses else ""
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    r.id,
                    r.language,
                    r.description,
                    COALESCE(c.slug, 'other') AS category,
                    COALESCE(l.address_text, '') AS location_text,
                    l.latitude,
                    l.longitude,
                    COALESCE(l.user_confirmed, FALSE) AS location_confirmed,
                    r.status
                FROM reports r
                LEFT JOIN categories c ON r.category_id = c.id
                LEFT JOIN locations l ON r.location_id = l.id
                """ + where_sql + " ORDER BY r.created_at DESC",
                tuple(params),
            )
            rows = cur.fetchall()

    return [
        ReportResponse(
            id=row[0],
            language=row[1],
            description=row[2],
            category=row[3],
            location_text=row[4],
            latitude=row[5],
            longitude=row[6],
            location_confirmed=row[7],
            status=row[8],
        )
        for row in rows
    ]


@router.get("/{report_id}", response_model=ReportResponse)
def get_report(report_id: str):
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    r.id,
                    r.language,
                    r.description,
                    COALESCE(c.slug, 'other') AS category,
                    COALESCE(l.address_text, '') AS location_text,
                    l.latitude,
                    l.longitude,
                    COALESCE(l.user_confirmed, FALSE) AS location_confirmed,
                    r.status
                FROM reports r
                LEFT JOIN categories c ON r.category_id = c.id
                LEFT JOIN locations l ON r.location_id = l.id
                WHERE r.id = %s
                """,
                (report_id,),
            )
            row = cur.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Report not found")
            history = _fetch_status_history(cur, report_id)

    return ReportResponse(
        id=row[0],
        language=row[1],
        description=row[2],
        category=row[3],
        location_text=row[4],
        latitude=row[5],
        longitude=row[6],
        location_confirmed=row[7],
        status=row[8],
        status_history=history,
    )


@router.post("/{report_id}/status", response_model=ReportResponse)
def add_status_update(report_id: str, payload: StatusUpdateCreate):
    normalized_status = payload.status.strip().lower().replace(" ", "_")
    if normalized_status not in ALLOWED_STATUSES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid status. Allowed: {sorted(ALLOWED_STATUSES)}",
        )

    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM reports WHERE id = %s", (report_id,))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail="Report not found")

            cur.execute(
                "UPDATE reports SET status = %s WHERE id = %s",
                (normalized_status, report_id),
            )
            cur.execute(
                """
                INSERT INTO status_updates (report_id, status, note, updated_by)
                VALUES (%s, %s, %s, %s)
                """,
                (
                    report_id,
                    normalized_status,
                    payload.note or f"Status updated to {normalized_status}",
                    payload.updated_by,
                ),
            )

            cur.execute(
                """
                SELECT
                    r.id,
                    r.language,
                    r.description,
                    COALESCE(c.slug, 'other') AS category,
                    COALESCE(l.address_text, '') AS location_text,
                    l.latitude,
                    l.longitude,
                    COALESCE(l.user_confirmed, FALSE) AS location_confirmed,
                    r.status
                FROM reports r
                LEFT JOIN categories c ON r.category_id = c.id
                LEFT JOIN locations l ON r.location_id = l.id
                WHERE r.id = %s
                """,
                (report_id,),
            )
            row = cur.fetchone()
            history = _fetch_status_history(cur, report_id)
        conn.commit()

    return ReportResponse(
        id=row[0],
        language=row[1],
        description=row[2],
        category=row[3],
        location_text=row[4],
        latitude=row[5],
        longitude=row[6],
        location_confirmed=row[7],
        status=row[8],
        status_history=history,
    )
