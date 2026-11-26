from uuid import uuid4
from fastapi import APIRouter, HTTPException
from backend.app.db import get_connection
from backend.app.schemas import ReportCreate, ReportResponse

router = APIRouter(prefix="/api/reports", tags=["reports"])


@router.post("", response_model=ReportResponse, status_code=201)
def create_report(payload: ReportCreate):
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
        conn.commit()

    return ReportResponse(
        id=report_id,
        status=status,
        **payload.model_dump(),
    )


@router.get("", response_model=list[ReportResponse])
def list_reports():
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
                ORDER BY r.created_at DESC
                """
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
    )
