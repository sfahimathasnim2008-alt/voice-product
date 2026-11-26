from fastapi import APIRouter, HTTPException
from backend.app.db import get_connection
from backend.app.schemas import (
    GroupReviewRequest,
    GroupReviewResponse,
    ReviewedGroup,
    GroupSuggestionsResponse,
    ReportResponse,
    SuggestedGroup,
)
from backend.app.services.similarity import build_group_suggestions

router = APIRouter(prefix="/api/groups", tags=["groups"])

ALLOWED_DECISIONS = {"approved", "rejected"}


@router.get("", response_model=list[ReviewedGroup])
def list_reviewed_groups():
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """SELECT g.id, g.title, COALESCE(c.slug, 'other'), g.review_status,
                          COALESCE(array_agg(l.report_id ORDER BY l.report_id)
                                   FILTER (WHERE l.report_id IS NOT NULL), ARRAY[]::varchar[])
                   FROM issue_groups g
                   LEFT JOIN categories c ON c.id = g.category_id
                   LEFT JOIN report_group_links l ON l.group_id = g.id
                   WHERE g.review_status IN ('approved', 'rejected')
                   GROUP BY g.id, c.slug ORDER BY g.created_at DESC"""
            )
            rows = cur.fetchall()
    return [dict(group_id=r[0], title=r[1], category=r[2], review_status=r[3], linked_report_ids=r[4]) for r in rows]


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


@router.post("/review", response_model=GroupReviewResponse, status_code=201)
def review_group(payload: GroupReviewRequest):
    decision = payload.decision
    if decision not in ALLOWED_DECISIONS:
        raise HTTPException(
            status_code=400,
            detail="Invalid decision. Use 'approved' or 'rejected'.",
        )

    unique_report_ids = list(dict.fromkeys(payload.report_ids))
    if len(unique_report_ids) != len(payload.report_ids):
        raise HTTPException(status_code=400, detail="Duplicate report_ids are not allowed.")
    if len(unique_report_ids) < 2:
        raise HTTPException(
            status_code=400,
            detail="At least two distinct report_ids are required to review a group.",
        )

    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id FROM reports WHERE id = ANY(%s)",
                (unique_report_ids,),
            )
            existing_ids = {row[0] for row in cur.fetchall()}
            missing = [rid for rid in unique_report_ids if rid not in existing_ids]
            if missing:
                raise HTTPException(
                    status_code=404,
                    detail=f"Reports not found: {missing}",
                )

            cur.execute("SELECT id FROM categories WHERE slug = %s", (payload.category,))
            cat_row = cur.fetchone()
            if not cat_row:
                raise HTTPException(status_code=400, detail="Unknown category slug")
            category_id = cat_row[0] if cat_row else None

            cur.execute(
                """
                INSERT INTO issue_groups (title, category_id, review_status)
                VALUES (%s, %s, %s)
                RETURNING id
                """,
                (payload.title, category_id, decision),
            )
            group_id = cur.fetchone()[0]

            for rid in unique_report_ids:
                cur.execute(
                    """
                    INSERT INTO report_group_links (
                        report_id, group_id, review_status, reviewed_by, reviewed_at
                    )
                    VALUES (%s, %s, %s, %s, NOW())
                    """,
                    (rid, group_id, decision, payload.reviewed_by),
                )
        conn.commit()

    return GroupReviewResponse(
        group_id=group_id,
        title=payload.title,
        category=payload.category,
        review_status=decision,
        reviewed_by=payload.reviewed_by,
        linked_report_ids=unique_report_ids,
    )
