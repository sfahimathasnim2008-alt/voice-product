import re

CATEGORY_KEYWORDS: dict[str, list[str]] = {
    "pothole": ["pothole", "road", "damaged road", "crack", "tar", "bump", "குழி", "சாலை", "गड्ढा", "सड़क"],
    "garbage": ["garbage", "trash", "waste", "rubbish", "dump", "overflow", "குப்பை", "கழிவு", "कचरा", "कूड़ा"],
    "water_leakage": ["water", "leak", "leakage", "pipe", "burst", "tap", "தண்ணீர்", "குழாய்", "पानी", "पाइप"],
    "streetlight": ["streetlight", "street light", "light", "lamp", "dark", "bulb", "விளக்கு", "தெருவிளக்கு", "लाइट", "बत्ती"],
    "drainage": ["drain", "drainage", "sewage", "clogged", "blocked", "waterlogging", "கழிவுநீர்", "வடிகால்", "नाली", "जलभराव"],
}


def classify_complaint(text: str) -> dict:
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

    return {
        "suggested_category": best_category,
        "suggested_description": short_description,
        "location_clue": location_clue,
        "confidence": confidence,
        "needs_user_confirmation": True,
    }
