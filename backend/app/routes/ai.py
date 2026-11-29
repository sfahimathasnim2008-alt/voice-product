import os
import re
import json
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from urllib.error import URLError, HTTPError

from fastapi import APIRouter, File, HTTPException, UploadFile, Form
from pydantic import BaseModel, Field
from backend.app.schemas import ClassifyRequest, ClassifyResponse
from backend.app.services.classifier import classify_complaint

router = APIRouter(prefix="/api/ai", tags=["ai"])

CITY_HINTS = {
    "chennai": ("Chennai", 13.0827, 80.2707),
    "madras": ("Chennai", 13.0827, 80.2707),
    "bengaluru": ("Bengaluru", 12.9716, 77.5946),
    "bangalore": ("Bengaluru", 12.9716, 77.5946),
}
CITY_COORDS = {"Chennai": (13.0827, 80.2707), "Bengaluru": (12.9716, 77.5946)}
AREA_MARKERS = r"(?:near|at|in|on|around|beside|pakka|kitta|[-–]\s*la)"
ISSUE_WORDS = r"(?:pothole|road|street|streetlight|light|garbage|trash|waste|drain|drainage|sewage|water|leak|signal|manhole|issue|problem|குழி|சாலை|குப்பை|தண்ணீர்|விளக்கு)"


class ParseVoiceRequest(BaseModel):
    transcript: str = Field(min_length=2, max_length=2000)
    language: str = "en"
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)


class ResolveAreaRequest(BaseModel):
    spoken_area: str | None = Field(default=None, max_length=300)
    transcript: str | None = Field(default=None, max_length=2000)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)


def _city_hint(text: str) -> str | None:
    lowered = text.lower()
    for hint, (city, _, _) in CITY_HINTS.items():
        if re.search(r"\b" + re.escape(hint) + r"\b", lowered):
            return city
    return None


def _extract_area(text: str) -> str | None:
    suffix = re.search(rf"([\w][\w\u0080-\uffff ,.'/-]{{1,100}}?)\s*[-–]\s*la\b(?=\s|$)", text, re.I)
    if suffix:
        phrase = re.sub(rf"\b{ISSUE_WORDS}\b", "", suffix.group(1), flags=re.I).strip(" ,.-")
        if phrase:
            return re.sub(r"\s+", " ", phrase)[:120]
    # Capture from a location cue up to the issue description or sentence end.
    match = re.search(
        rf"\b{AREA_MARKERS}\s+([\w\u0080-\uffff][\w\u0080-\uffff ,.'/-]{{1,100}}?)(?=\s+{ISSUE_WORDS}\b|[,;.!?]|$)",
        text,
        flags=re.IGNORECASE,
    )
    if match:
        phrase = re.sub(r"\s+", " ", match.group(1)).strip(" ,.-")
        phrase = re.sub(r"\b(?:there|is|are|has|have|a|an|the)\s*$", "", phrase, flags=re.I).strip()
        if phrase:
            return phrase[:120]
    # Area and city names are useful even when speech omits a preposition.
    city = _city_hint(text)
    if city:
        return city
    return None


def _resolve_location(spoken_area: str | None, source_text: str, latitude: float | None, longitude: float | None) -> dict:
    city = _city_hint((spoken_area or "") + " " + source_text)
    ward = spoken_area
    lat = lng = None
    if spoken_area:
        query = spoken_area
        if city and city.lower() not in query.lower():
            query += ", " + city
        try:
            params = urlencode({"q": query, "format": "jsonv2", "limit": 1})
            req = Request("https://nominatim.openstreetmap.org/search?" + params,
                          headers={"User-Agent": "OoruVoice/1.0 (civic issue reporting)"})
            with urlopen(req, timeout=3.5) as response:
                results = json.loads(response.read().decode("utf-8"))
            if results:
                lat, lng = float(results[0]["lat"]), float(results[0]["lon"])
                address = results[0].get("name") or results[0].get("display_name", "")
                ward = ward or address
                city = city or _city_hint(results[0].get("display_name", ""))
        except (URLError, HTTPError, TimeoutError, ValueError, KeyError, json.JSONDecodeError):
            pass
    source = "Spoken Area Lock" if spoken_area else "Device GPS"
    # Use device coordinates on a failed lookup; otherwise center on a recognized city.
    if lat is None and latitude is not None and longitude is not None:
        lat, lng, source = latitude, longitude, "Device GPS"
    if lat is None and city in CITY_COORDS:
        lat, lng = CITY_COORDS[city]
    return {"spoken_area": spoken_area, "landmark": spoken_area, "ward_or_zone": ward,
            "city": city, "resolved_lat": lat, "resolved_lng": lng,
            "latitude": lat, "longitude": lng, "location_source": source}


def _voice_result(transcript: str, language: str, latitude: float | None, longitude: float | None) -> dict:
    classification = classify_complaint(transcript, language)
    category_key = classification["suggested_category"]
    category_names = {
        "pothole": ("Pothole / Road Damage", "Pothole / Road damage"),
        "streetlight": ("Streetlight Outage", "Streetlight"),
        "drainage": ("Waterlogging / Drainage", "Blocked drainage"),
        "water_leakage": ("Water Leakage", "Water leakage"),
        "garbage": ("Garbage / Obstruction", "Garbage accumulation"),
        "other": ("Other Civic Issue", "Other"),
    }
    category, local_category = category_names[category_key]
    area = classification.get("location_clue") or _extract_area(transcript)
    if not area:
        area = _extract_area(transcript)
    location = _resolve_location(area, transcript, latitude, longitude)
    severity = "High" if re.search(r"\b(emergency|dangerous|major|severe|open manhole|live wire|flooding)\b", transcript, re.I) else "Medium"
    urgency = 9 if severity == "High" else (6 if category_key in {"water_leakage", "drainage"} else 4)
    needs_followup = not bool(category_key != "other" and area)
    question = "Which street or landmark is this issue near?" if not area else "What issue are you reporting?"
    summary = f"A {category.lower()} issue was reported"
    if area:
        summary += f" near {area}"
    summary += "."
    return {"transcript": transcript, "category": category, "localCategory": local_category,
            "category_key": category_key, "severity": severity, "urgency_score": urgency,
            **location, "clean_english_summary": summary, "needs_followup": needs_followup,
            "followup_question": question}


@router.post("/resolve-area")
def resolve_area(payload: ResolveAreaRequest):
    source_text = payload.transcript or payload.spoken_area or ""
    area = payload.spoken_area or _extract_area(source_text)
    return _resolve_location(area, source_text, payload.latitude, payload.longitude)


@router.post("/parse-voice")
def parse_voice(payload: ParseVoiceRequest):
    return _voice_result(payload.transcript, payload.language, payload.latitude, payload.longitude)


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
