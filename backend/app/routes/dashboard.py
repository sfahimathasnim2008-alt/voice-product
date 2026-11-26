from fastapi import APIRouter
from backend.app.db import get_connection
from backend.app.schemas import CategoryCount, DashboardSummaryResponse, ReportResponse

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=DashboardSummaryResponse)
def get_dashboard_summary():
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) FROM reports")
            total_reports = cur.fetchone()[0]

            cur.execute(
                """
                SELECT COALESCE(c.slug, 'other') AS category, COUNT(r.id) AS cnt
                FROM categories c
                LEFT JOIN reports r ON r.category_id = c.id
                GROUP BY c.slug
                ORDER BY cnt DESC, c.slug ASC
                """
            )
            by_category = [
                CategoryCount(category=row[0], count=row[1]) for row in cur.fetchall()
            ]

            cur.execute(
                """
                SELECT status, COUNT(*)
                FROM reports
                GROUP BY status
                """
            )
            by_status = {row[0]: row[1] for row in cur.fetchall()}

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
                LIMIT 10
                """
            )
            recent_reports = [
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
                for row in cur.fetchall()
            ]

    return DashboardSummaryResponse(
        total_reports=total_reports,
        by_category=by_category,
        by_status=by_status,
        recent_reports=recent_reports,
    )
