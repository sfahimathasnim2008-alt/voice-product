from fastapi import APIRouter
from backend.app.db import get_connection
from backend.app.schemas import GroupSuggestionsResponse, ReportResponse, SuggestedGroup
from backend.app.services.similarity import build_group_suggestions

router = APIRouter(prefix="/api/groups", tags=["groups"])


@router.get("/suggestions", response_model=GroupSuggestionsResponse)
def list_group_suggestions():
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

    reports = [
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

    raw_suggestions = build_group_suggestions(reports)
    parsed = [SuggestedGroup(**item) for item in raw_suggestions]
    return GroupSuggestionsResponse(
        total_suggestions=len(parsed),
        suggestions=parsed,
    )
