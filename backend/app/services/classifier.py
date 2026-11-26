import re
import os
import json
from urllib.request import Request, urlopen
from urllib.error import URLError

CATEGORY_KEYWORDS: dict[str, list[str]] = {
    "pothole": ["pothole", "road", "damaged road", "crack", "tar", "bump", "குழி", "சாலை", "गड्ढा", "सड़क"],
    "garbage": ["garbage", "trash", "waste", "rubbish", "dump", "overflow", "குப்பை", "கழிவு", "कचरा", "कूड़ा"],
    "water_leakage": ["water", "leak", "leakage", "pipe", "burst", "tap", "தண்ணீர்", "குழாய்", "पानी", "पाइप"],
    "streetlight": ["streetlight", "street light", "light", "lamp", "dark", "bulb", "விளக்கு", "தெருவிளக்கு", "लाइट", "बत्ती"],
    "drainage": ["drain", "drainage", "sewage", "clogged", "blocked", "waterlogging", "கழிவுநீர்", "வடிகால்", "नाली", "जलभराव"],
}


def classify_complaint(text: str, language: str = "en") -> dict:
    cleaned = " ".join(text.strip().split())
    lowered = cleaned.lower()

    best_category = "other"
    best_hits = 0

    for category, keywords in CATEGORY_KEYWORDS.items():
        hits = sum(1 for kw in keywords if kw in lowered)
        if hits > best_hits:
            best_hits = hits
            best_category = category

    location_clue = None
    match = re.search(
        r"\b(?:near|at|in|on)\s+([A-Za-z0-9\s,.-]{3,60}?)(?=$|[.,;!?]|\s+(?:has|is|are|for|since|from)\b)",
        cleaned,
        flags=re.IGNORECASE,
    )
    if match:
        location_clue = match.group(1).strip(" ,.-")

    confidence = "high" if best_hits >= 2 else ("medium" if best_hits == 1 else "low")
    short_description = cleaned if len(cleaned) <= 240 else f"{cleaned[:237].rstrip()}..."

    fallback = {
        "suggested_category": best_category,
        "suggested_description": short_description,
        "location_clue": location_clue,
        "confidence": confidence,
        "needs_user_confirmation": True,
    }
    api_key = os.getenv("OPENAI_API_KEY") or os.getenv("GEMINI_API_KEY")
    if not api_key:
        return fallback
    try:
        if os.getenv("OPENAI_API_KEY"):
            body = {"model": os.getenv("OPENAI_CLASSIFIER_MODEL", "gpt-4o-mini"), "response_format": {"type": "json_object"}, "messages": [{"role": "system", "content": "Classify civic issue. Return JSON: suggested_category (pothole, garbage, water_leakage, streetlight, drainage, other), suggested_description, location_clue (string or null), confidence (high/medium/low)."}, {"role": "user", "content": f"Language: {language}\nComplaint: {cleaned}"}]}
            req = Request("https://api.openai.com/v1/chat/completions", data=json.dumps(body).encode(), headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"})
            with urlopen(req, timeout=12) as response:
                obj = json.loads(response.read())
            parsed = json.loads(obj["choices"][0]["message"]["content"])
        else:
            body = {"contents": [{"parts": [{"text": f"Return only JSON with suggested_category (pothole, garbage, water_leakage, streetlight, drainage, other), suggested_description, location_clue (string or null), confidence (high/medium/low). Language {language}. Complaint: {cleaned}"}]}]}
            req = Request(f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={api_key}", data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
            with urlopen(req, timeout=12) as response:
                obj = json.loads(response.read())
            parsed = json.loads(obj["candidates"][0]["content"]["parts"][0]["text"])
        allowed = {"pothole", "garbage", "water_leakage", "streetlight", "drainage", "other"}
        if parsed.get("suggested_category") not in allowed or parsed.get("confidence") not in {"high", "medium", "low"}:
            return fallback
        return {**fallback, **parsed, "needs_user_confirmation": True}
    except Exception:
        return fallback
