from fastapi import APIRouter

from backend.app.db import get_connection
from backend.app.schemas import CategoryResponse

router = APIRouter(prefix="/api/categories", tags=["categories"])


@router.get("", response_model=list[CategoryResponse])
def list_categories():
    with get_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, slug, name, description FROM categories ORDER BY id ASC"
            )
            rows = cur.fetchall()
    return [
        CategoryResponse(id=row[0], slug=row[1], name=row[2], description=row[3])
        for row in rows
    ]
