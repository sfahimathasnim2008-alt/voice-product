import os
from fastapi import APIRouter, File, HTTPException, UploadFile, Form
from backend.app.schemas import ClassifyRequest, ClassifyResponse
from backend.app.services.classifier import classify_complaint

router = APIRouter(prefix="/api/ai", tags=["ai"])


@router.post("/classify", response_model=ClassifyResponse)
def classify_text(payload: ClassifyRequest):
    result = classify_complaint(payload.text, payload.language)
    return ClassifyResponse(**result)


@router.post("/transcribe")
async def transcribe_audio(file: UploadFile = File(...), language: str | None = Form(default=None)):
    api_key = os.getenv("OPENAI_API_KEY") or os.getenv("GROQ_API_KEY")
    if not api_key:
        raise HTTPException(status_code=501, detail="Server-side transcription requires OPENAI_API_KEY or GROQ_API_KEY. Use the browser Web Speech API instead.")
    try:
        from openai import OpenAI
    except ImportError:
        raise HTTPException(status_code=501, detail="Install the optional openai package to enable server-side transcription.")
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded audio file is empty")
    base_url = "https://api.groq.com/openai/v1" if os.getenv("GROQ_API_KEY") and not os.getenv("OPENAI_API_KEY") else None
    client = OpenAI(api_key=api_key, base_url=base_url)
    try:
        result = client.audio.transcriptions.create(model="whisper-large-v3-turbo" if base_url else "whisper-1", file=(file.filename or "audio.webm", content), language=language)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Transcription provider request failed: {exc.__class__.__name__}")
    return {"transcription": result.text, "language": language, "needs_user_confirmation": True}
