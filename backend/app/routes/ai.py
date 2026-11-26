from fastapi import APIRouter
from backend.app.schemas import ClassifyRequest, ClassifyResponse
from backend.app.services.classifier import classify_complaint

router = APIRouter(prefix="/api/ai", tags=["ai"])


@router.post("/classify", response_model=ClassifyResponse)
def classify_text(payload: ClassifyRequest):
    result = classify_complaint(payload.text)
    return ClassifyResponse(**result)
