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
LANGUAGE_ALIASES = {"en": "en-IN", "ta": "ta-IN", "hi": "hi-IN", "kn": "kn-IN", "te": "te-IN", "ml": "ml-IN"}
LANGUAGE_TEXT = {
    "en-IN": {"name": "English", "followup_issue": "What problem are you seeing?", "followup_area": "Which street or landmark is this near?", "confirm": "Say Confirm to submit or Cancel to edit.", "ready": "Ready to report {category}{area}. Say Confirm to submit, say Change location to followed by a landmark to edit, or say Cancel.", "summary": "A {category} issue was reported{area}.", "need_location": "I have the issue details, but need your location before submitting."},
    "ta-IN": {"name": "Tamil", "followup_issue": "சாலையில் என்ன பிரச்சினை தெரிகிறது?", "followup_area": "இந்தப் பிரச்சினை எந்தத் தெரு அல்லது இடத்திற்கு அருகில் உள்ளது?", "confirm": "சமர்ப்பிக்க உறுதிப்படுத்தவும் அல்லது திருத்த ரத்து எனச் சொல்லவும்.", "ready": "{category}{area} புகாரை பதிவு செய்யத் தயாராக உள்ளது. உறுதிப்படுத்த சமர்ப்பிக்கவும் எனச் சொல்லுங்கள்; இடத்தை மாற்ற இடத்தை மாற்று எனச் சொல்லுங்கள்.", "summary": "{area} பகுதியில் {category} பிரச்சினை பதிவாகியுள்ளது.", "need_location": "பிரச்சினை விவரம் கிடைத்தது. சமர்ப்பிக்க உங்கள் இடம் தேவை."},
    "hi-IN": {"name": "Hindi", "followup_issue": "सड़क पर आपको क्या समस्या दिख रही है?", "followup_area": "यह समस्या किस सड़क या जगह के पास है?", "confirm": "जमा करने के लिए पुष्टि कहें या बदलाव के लिए रद्द कहें।", "ready": "{area} के पास {category} की शिकायत तैयार है। जमा करने के लिए पुष्टि कहें या जगह बदलने के लिए जगह बदलें कहें।", "summary": "{area} के पास {category} की समस्या दर्ज की गई।", "need_location": "समस्या का विवरण मिल गया। जमा करने के लिए आपका स्थान चाहिए।"},
    "kn-IN": {"name": "Kannada", "followup_issue": "ರಸ್ತೆಯಲ್ಲಿ ಯಾವ ಸಮಸ್ಯೆ ಕಾಣುತ್ತಿದೆ?", "followup_area": "ಈ ಸಮಸ್ಯೆ ಯಾವ ರಸ್ತೆ ಅಥವಾ ಸ್ಥಳದ ಬಳಿ ಇದೆ?", "confirm": "ಸಲ್ಲಿಸಲು ಖಚಿತಪಡಿಸಿ ಅಥವಾ ಬದಲಾಯಿಸಲು ರದ್ದು ಎಂದು ಹೇಳಿ.", "ready": "{area} ಬಳಿ {category} ವರದಿ ಸಿದ್ಧವಾಗಿದೆ. ಸಲ್ಲಿಸಲು ಖಚಿತಪಡಿಸಿ ಎಂದು ಹೇಳಿ ಅಥವಾ ಸ್ಥಳ ಬದಲಾಯಿಸಲು ಸ್ಥಳ ಬದಲಿಸಿ ಎಂದು ಹೇಳಿ.", "summary": "{area} ಬಳಿ {category} ಸಮಸ್ಯೆ ವರದಿಯಾಗಿದೆ.", "need_location": "ಸಮಸ್ಯೆಯ ವಿವರ ಸಿಕ್ಕಿದೆ. ಸಲ್ಲಿಸಲು ನಿಮ್ಮ ಸ್ಥಳ ಬೇಕು."},
    "te-IN": {"name": "Telugu", "followup_issue": "రోడ్డుపై మీరు ఏ సమస్యను చూస్తున్నారు?", "followup_area": "ఈ సమస్య ఏ వీధి లేదా ప్రాంతం దగ్గర ఉంది?", "confirm": "సమర్పించడానికి నిర్ధారించండి లేదా మార్చడానికి రద్దు అని చెప్పండి.", "ready": "{area} దగ్గర {category} ఫిర్యాదు సిద్ధంగా ఉంది. సమర్పించడానికి నిర్ధారించండి అని చెప్పండి లేదా స్థలం మార్చడానికి స్థలం మార్చు అని చెప్పండి.", "summary": "{area} దగ్గర {category} సమస్య నమోదైంది.", "need_location": "సమస్య వివరాలు వచ్చాయి. సమర్పించడానికి మీ స్థానం అవసరం."},
    "ml-IN": {"name": "Malayalam", "followup_issue": "റോഡിൽ എന്ത് പ്രശ്നമാണ് കാണുന്നത്?", "followup_area": "ഈ പ്രശ്നം ഏത് വഴിയുടെയോ സ്ഥലത്തിന്റെയോ സമീപമാണ്?", "confirm": "സമർപ്പിക്കാൻ സ്ഥിരീകരിക്കുക അല്ലെങ്കിൽ മാറ്റാൻ റദ്ദാക്കുക എന്ന് പറയുക.", "ready": "{area} സമീപമുള്ള {category} പരാതി തയ്യാറാണ്. സമർപ്പിക്കാൻ സ്ഥിരീകരിക്കുക എന്ന് പറയുക.", "summary": "{area} സമീപം {category} പ്രശ്നം റിപ്പോർട്ട് ചെയ്തു.", "need_location": "പ്രശ്നത്തിന്റെ വിശദാംശങ്ങൾ ലഭിച്ചു. സമർപ്പിക്കാൻ നിങ്ങളുടെ സ്ഥാനം ആവശ്യമാണ്."},
}
CATEGORY_LABELS = {
    "en-IN": {"pothole": "Pothole / road damage", "garbage": "Garbage", "water_leakage": "Water leakage", "streetlight": "Streetlight outage", "drainage": "Drainage", "other": "civic issue"},
    "ta-IN": {"pothole": "சாலை பள்ளம்", "garbage": "குப்பை", "water_leakage": "தண்ணீர் கசிவு", "streetlight": "தெருவிளக்கு", "drainage": "வடிகால்", "other": "பொது பிரச்சினை"},
    "hi-IN": {"pothole": "सड़क का गड्ढा", "garbage": "कचरा", "water_leakage": "पानी का रिसाव", "streetlight": "स्ट्रीट लाइट", "drainage": "जल निकासी", "other": "नागरिक समस्या"},
    "kn-IN": {"pothole": "ರಸ್ತೆಯ ಗುಂಡಿ", "garbage": "ಕಸ", "water_leakage": "ನೀರು ಸೋರಿಕೆ", "streetlight": "ಬೀದಿ ದೀಪ", "drainage": "ಚರಂಡಿ", "other": "ನಾಗರಿಕ ಸಮಸ್ಯೆ"},
    "te-IN": {"pothole": "రోడ్డుపై గుంత", "garbage": "చెత్త", "water_leakage": "నీటి లీక్", "streetlight": "వీధి దీపం", "drainage": "డ్రైనేజీ", "other": "పౌర సమస్య"},
    "ml-IN": {"pothole": "റോഡിലെ കുഴി", "garbage": "മാലിന്യം", "water_leakage": "വെള്ളം ചോർച്ച", "streetlight": "തെരുവ് വിളക്ക്", "drainage": "ഓട", "other": "പൊതു പ്രശ്നം"},
}
CATEGORY_TERMS = {
    "pothole": ["pothole", "road damage", "road broken", "kuzhi", "குழி", "சாலை சேதம்", "गड्ढा", "सड़क टूटी", "ಗುಂಡಿ", "ರಸ್ತೆ ಹಾಳು", "గుంత", "రోడ్డు పాడై", "കുഴി", "റോഡ് തകർന്നു"],
    "garbage": ["garbage", "trash", "waste", "rubbish", "kuppai", "குப்பை", "கழிவு", "कचरा", "ಕಸ", "చెత్త", "മാലിന്യം"],
    "water_leakage": ["water leak", "leakage", "pipe burst", "thanni leak", "தண்ணீர் கசிவு", "पानी का रिसाव", "ನೀರು ಸೋರಿಕೆ", "నీటి లీక్", "വെള്ളം ചോർച്ച"],
    "streetlight": ["streetlight", "street light", "lamp", "vilakku", "தெருவிளக்கு", "लाइट", "बत्ती", "ಬೀದಿ ದೀಪ", "వీధి దీపం", "തെരുവ് വിളക്ക്"],
    "drainage": ["drain", "drainage", "sewage", "waterlogging", "blocked drain", "வடிகால்", "கழிவுநீர்", "नाली", "जलभराव", "ಚರಂಡಿ", "డ్రైనేజీ", "ഓട"],
}
AREA_CUES = {
    "ta-IN": ["near", "at", "in", "on", "around", "beside", "pakka", "pakkathula", "kitta", "கிட்ட", "அருகில்", "பக்கத்தில்", "-la"],
    "hi-IN": ["near", "at", "in", "on", "around", "beside", "ke paas", "पास", "के पास", "में"],
    "kn-IN": ["near", "at", "in", "on", "around", "beside", "ಹತ್ತಿರ", "ಬಳಿ"],
    "te-IN": ["near", "at", "in", "on", "around", "beside", "దగ్గర", "పక్కన"],
    "ml-IN": ["near", "at", "in", "on", "around", "beside", "അടുത്ത്", "സമീപം"],
    "en-IN": ["near", "at", "in", "on", "around", "beside", "pakka", "kitta", "-la"],
}
POSTFIX_AREA_CUES = {
    "ta-IN": ["pakkathula", "kitta", "அருகில்", "பக்கத்தில்", "கிட்ட"],
    "hi-IN": ["ke paas", "के पास", "पास"],
    "kn-IN": ["ಹತ್ತಿರ", "ಬಳಿ"],
    "te-IN": ["దగ్గర", "పక్కన"],
    "ml-IN": ["അടുത്ത്", "സമീപം"],
    "en-IN": [],
}


def _detect_language(text: str, requested: str | None) -> str:
    if requested and requested.lower() not in {"auto", "detect"}:
        base = requested.lower().split("-")[0]
        if base in LANGUAGE_ALIASES:
            return LANGUAGE_ALIASES[base]
    lowered = text.lower()
    for code, pattern in (("ta-IN", r"[\u0B80-\u0BFF]"), ("hi-IN", r"[\u0900-\u097F]"),
                          ("kn-IN", r"[\u0C80-\u0CFF]"), ("te-IN", r"[\u0C00-\u0C7F]"),
                          ("ml-IN", r"[\u0D00-\u0D7F]")):
        if re.search(pattern, text):
            return code
    romanized = {
        "ta-IN": r"\b(kuzhi|kuppai|thanni|saalai|vilakku|pakkathula| pakkam|irukku|aagala)\b",
        "hi-IN": r"\b(gaddha|kachra|paani|sadak|nali|hai|ke paas)\b",
        "kn-IN": r"\b(kasa|neeru|gundi|raste|hatthira)\b",
        "te-IN": r"\b(chetta|neellu|gunta|dari|daggara)\b",
        "ml-IN": r"\b(maalinyam|vellam|kuzi|aduth|vazhi)\b",
    }
    for code, pattern in romanized.items():
        if re.search(pattern, lowered):
            return code
    return "en-IN"


def _localized(locale: str, key: str, **values: str) -> str:
    template = LANGUAGE_TEXT[locale][key]
    return template.format(**values)


def _classify_multilingual(text: str) -> str:
    lowered = text.lower()
    for category, terms in CATEGORY_TERMS.items():
        if any(term.lower() in lowered for term in terms):
            return category
    return "other"


def _high_urgency(text: str) -> bool:
    terms = ("emergency", "dangerous", "major", "severe", "open manhole", "live wire", "flooding",
             "ஆபத்து", "மின்கம்பி", "வெள்ளம்", "खतरा", "बाढ़", "बिजली का तार", "ಅಪಾಯ", "ಪ್ರವಾಹ",
             "ప్రమాదం", "వరద", "അപകടം", "വെള്ളപ്പൊക്കം")
    lowered = text.lower()
    return any(term.lower() in lowered for term in terms)


class ParseVoiceRequest(BaseModel):
    transcript: str = Field(min_length=2, max_length=2000)
    language: str | None = None
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)


class ResolveAreaRequest(BaseModel):
    spoken_area: str | None = Field(default=None, max_length=300)
    transcript: str | None = Field(default=None, max_length=2000)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)


def _city_hint(text: str) -> str | None:
    lowered = text.lower()
    native_hints = {"சென்னை": "Chennai", "ಬೆಂಗಳೂರು": "Bengaluru", "బెంగళూరు": "Bengaluru", "ബെംഗളൂരു": "Bengaluru"}
    for hint, city in native_hints.items():
        if hint in lowered:
            return city
    for hint, (city, _, _) in CITY_HINTS.items():
        if re.search(r"\b" + re.escape(hint) + r"\b", lowered):
            return city
    return None


def _extract_area(text: str, locale: str = "en-IN") -> str | None:
    suffix = re.search(rf"([\w][\w\u0080-\uffff ,.'/-]{{1,100}}?)\s*[-–]\s*la\b(?=\s|$)", text, re.I)
    if suffix:
        phrase = re.sub(rf"\b{ISSUE_WORDS}\b", "", suffix.group(1), flags=re.I).strip(" ,.-")
        if phrase:
            return re.sub(r"\s+", " ", phrase)[:120]
    postfixes = POSTFIX_AREA_CUES.get(locale, [])
    if postfixes:
        postfix_pattern = "|".join(re.escape(cue) for cue in sorted(postfixes, key=len, reverse=True))
        postfix = re.search(rf"([\w\u0080-\uffff ,.'/-]{{2,100}}?)\s+(?:{postfix_pattern})(?=\s|[,;.!?]|$)", text, re.I)
        if postfix:
            phrase = postfix.group(1).strip(" ,.-")
            for term in sorted((term for values in CATEGORY_TERMS.values() for term in values), key=len, reverse=True):
                phrase = re.sub(rf"^{re.escape(term)}\b\s*", "", phrase, flags=re.I)
            phrase = re.sub(r"\s+", " ", phrase).strip(" ,.-")
            if phrase:
                return phrase[:120]
    # Capture from a location cue up to the issue description or sentence end.
    cues = AREA_CUES.get(locale, AREA_CUES["en-IN"])
    cue_pattern = "|".join(re.escape(cue) for cue in sorted(cues, key=len, reverse=True))
    terms = [term for values in CATEGORY_TERMS.values() for term in values]
    issue_pattern = "|".join(re.escape(term) for term in sorted(terms, key=len, reverse=True)) + "|" + ISSUE_WORDS
    match = re.search(rf"(?:\b(?:{cue_pattern})\b|[-–]\s*la)\s*([\w\u0080-\uffff][\w\u0080-\uffff ,.'/-]{{1,100}}?)(?=\s+(?:{issue_pattern})\b|[,;.!?]|$)", text, re.I)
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
    locale = _detect_language(transcript, language)
    classification = classify_complaint(transcript, locale)
    category_key = _classify_multilingual(transcript)
    if category_key == "other":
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
    area = _extract_area(transcript, locale) or classification.get("location_clue")
    if not area:
        area = _extract_area(transcript)
    location = _resolve_location(area, transcript, latitude, longitude)
    severity = "High" if _high_urgency(transcript) else "Medium"
    urgency = 9 if severity == "High" else (6 if category_key in {"water_leakage", "drainage"} else 4)
    needs_followup = not bool(category_key != "other" and area)
    question_key = "followup_issue" if category_key == "other" else "followup_area"
    question = _localized(locale, question_key)
    area_phrase = f" near {area}" if area else ""
    localized_area = f" {area}" if area else ""
    summary = f"A {category.lower()} issue was reported{area_phrase}."
    category_label = CATEGORY_LABELS[locale][category_key]
    localized_summary = _localized(locale, "summary", category=category_label, area=localized_area)
    reply = _localized(locale, "ready", category=category_label, area=localized_area)
    spoken_confirmation = _localized(locale, "confirm")
    return {"transcript": transcript, "category": category, "localCategory": local_category,
            "category_key": category_key, "severity": severity, "urgency_score": urgency,
            **location, "clean_english_summary": summary, "needs_followup": needs_followup,
            "language": locale, "detected_language": locale, "reply_text": reply,
            "followup_question": question, "spoken_confirmation": spoken_confirmation,
            "localized_summary": localized_summary}


@router.post("/resolve-area")
def resolve_area(payload: ResolveAreaRequest):
    source_text = payload.transcript or payload.spoken_area or ""
    area = payload.spoken_area or _extract_area(source_text, _detect_language(source_text, None))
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
        raise HTTPException(status_code=501, detail="Optional transcription API key not set. Configure OPENAI_API_KEY or GROQ_API_KEY, or use browser speech recognition instead.")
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
