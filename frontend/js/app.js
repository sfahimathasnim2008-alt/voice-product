/* Apply the saved or system theme before the shared stylesheet is loaded. */
(function () {
  "use strict";

  // Shared, keyless basemaps for the report and dashboard maps.
  window.OoruVoiceMaps = {
    addBaseLayers: function (map) {
      if (!window.L || !map) return;
      const street = window.L.tileLayer(
        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }
      );
      const imagery = window.L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        { maxZoom: 19, attribution: 'Imagery &copy; <a href="https://www.esri.com/">Esri</a> and its contributors' }
      );
      const streetLabels = window.L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
        { maxZoom: 19, attribution: 'Labels &copy; <a href="https://www.esri.com/">Esri</a>' }
      );
      const satellite = window.L.layerGroup([imagery, streetLabels]);
      street.addTo(map);
      window.L.control.layers({ Street: street, Satellite: satellite }, null, { collapsed: true, position: "topright" }).addTo(map);
    }
  };

  const THEME_KEY = "ooruvoice_theme";
  const validTheme = function (value) { return value === "light" || value === "dark"; };
  let savedTheme = "";
  try {
    savedTheme = localStorage.getItem(THEME_KEY) || "";
  } catch (error) {
    savedTheme = "";
  }

  const systemPrefersDark = typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const initialTheme = validTheme(savedTheme) ? savedTheme : (systemPrefersDark ? "dark" : "light");

  function applyTheme(theme, persist) {
    if (!validTheme(theme)) return;
    document.documentElement.setAttribute("data-theme", theme);
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute("content", theme === "dark" ? "#111a1d" : "#123b43");
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, theme);
      } catch (error) {
        // The current page still changes theme if browser storage is unavailable.
      }
    }
    updateThemeButtons(theme);
  }

  function updateThemeButtons(theme) {
    document.querySelectorAll("[data-theme-toggle]").forEach(function (toggleBtn) {
      const isDark = theme === "dark";
      const label = toggleBtn.querySelector("[data-theme-label]");
      const moonIcon = toggleBtn.querySelector(".theme-icon-moon");
      const sunIcon = toggleBtn.querySelector(".theme-icon-sun");
      toggleBtn.setAttribute("aria-pressed", String(isDark));
      if (label) label.textContent = isDark ? "Light" : "Dark";
      if (moonIcon) moonIcon.hidden = isDark;
      if (sunIcon) sunIcon.hidden = !isDark;
    });
  }

  window.OoruVoiceTheme = {
    getTheme: function () { return document.documentElement.getAttribute("data-theme") || "light"; },
    setTheme: function (theme) { applyTheme(theme, true); }
  };

  applyTheme(initialTheme, false);
  document.addEventListener("DOMContentLoaded", function () {
    updateThemeButtons(document.documentElement.getAttribute("data-theme") || initialTheme);
    document.querySelectorAll("[data-theme-toggle]").forEach(function (toggleBtn) {
      toggleBtn.addEventListener("click", function () {
        const nextTheme = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        applyTheme(nextTheme, true);
      });
    });
  });

  window.addEventListener("storage", function (event) {
    if (event.key !== THEME_KEY) return;
    const nextTheme = validTheme(event.newValue) ? event.newValue : (systemPrefersDark ? "dark" : "light");
    applyTheme(nextTheme, false);
  });

  const VOICE_LANGUAGES = [
    { code: "en-IN", label: "English" }, { code: "ta-IN", label: "தமிழ்" },
    { code: "hi-IN", label: "हिन्दी" }, { code: "kn-IN", label: "ಕನ್ನಡ" },
    { code: "te-IN", label: "తెలుగు" }, { code: "ml-IN", label: "മലയാളം" }
  ];
  const VOICE_COPY = {
    "en-IN": { button: "🎙 Say a command", listening: "Listening… Say a command.", noSupport: "Voice recognition is unavailable. Use the page controls or try a supported browser.", retry: "I couldn't hear that command. Please check microphone access and try again.", startError: "Voice input could not start. Check microphone permission and try again.", report: "Opening a new report.", track: "Opening report tracking.", dashboard: "Opening the dashboard.", alerts: "Reading neighborhood updates.", filter: "Filtering reports.", unknown: "I didn't catch that. Try report issue, check status, dashboard, alerts, or filter issues.", changed: "Voice language changed to English.", demo: "Starting the guest demo.", category: "Showing {category} reports." },
    "ta-IN": { button: "🎙 கட்டளை சொல்லுங்கள்", listening: "கேட்கிறது… கட்டளையைச் சொல்லுங்கள்.", noSupport: "இந்த உலாவியில் குரல் அறிதல் இல்லை. பக்கக் கட்டுப்பாடுகளைப் பயன்படுத்துங்கள்.", retry: "கட்டளை கேட்கவில்லை. மைக்ரோஃபோன் அனுமதியைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.", startError: "குரலைத் தொடங்க முடியவில்லை. மைக்ரோஃபோன் அனுமதியைச் சரிபார்க்கவும்.", report: "புதிய புகார் பக்கத்தைத் திறக்கிறது.", track: "புகார் நிலையைத் திறக்கிறது.", dashboard: "முகப்புப் பலகையைத் திறக்கிறது.", alerts: "அருகிலுள்ள புகார் புதுப்பிப்புகளைப் படிக்கிறது.", filter: "புகார்களை வடிகட்டுகிறது.", unknown: "கட்டளை புரியவில்லை. புகார், நிலை, முகப்புப் பலகை அல்லது புதுப்பிப்புகள் என்று சொல்லுங்கள்.", changed: "குரல் மொழி தமிழாக மாற்றப்பட்டது.", demo: "விருந்தினர் விளக்கத்தைத் தொடங்குகிறது.", category: "{category} புகார்களைக் காட்டுகிறது." },
    "hi-IN": { button: "🎙 आदेश बोलें", listening: "सुन रहा है… आदेश बोलें।", noSupport: "इस ब्राउज़र में आवाज़ पहचान उपलब्ध नहीं है। पेज के नियंत्रण इस्तेमाल करें।", retry: "आदेश सुनाई नहीं दिया। माइक्रोफ़ोन अनुमति जाँचकर फिर कोशिश करें।", startError: "आवाज़ शुरू नहीं हुई। माइक्रोफ़ोन अनुमति जाँचकर फिर कोशिश करें।", report: "नई शिकायत खोल रहा है।", track: "रिपोर्ट की स्थिति खोल रहा है।", dashboard: "डैशबोर्ड खोल रहा है।", alerts: "आस-पास की अपडेट पढ़ रहा है।", filter: "रिपोर्ट फ़िल्टर कर रहा है।", unknown: "आदेश समझ नहीं आया। शिकायत, स्थिति, डैशबोर्ड या अपडेट कहें।", changed: "आवाज़ की भाषा हिन्दी कर दी गई है।", demo: "अतिथि डेमो शुरू कर रहा है।", category: "{category} रिपोर्ट दिखा रहा है।" },
    "kn-IN": { button: "🎙 ಆದೇಶ ಹೇಳಿ", listening: "ಕೇಳುತ್ತಿದೆ… ಆದೇಶ ಹೇಳಿ.", noSupport: "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ಲಭ್ಯವಿಲ್ಲ. ಪುಟದ ನಿಯಂತ್ರಣ ಬಳಸಿ.", retry: "ಆದೇಶ ಕೇಳಿಸಲಿಲ್ಲ. ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.", startError: "ಧ್ವನಿ ಪ್ರಾರಂಭವಾಗಲಿಲ್ಲ. ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ಪರಿಶೀಲಿಸಿ.", report: "ಹೊಸ ವರದಿ ತೆರೆಯುತ್ತಿದೆ.", track: "ವರದಿ ಸ್ಥಿತಿಯನ್ನು ತೆರೆಯುತ್ತಿದೆ.", dashboard: "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ತೆರೆಯುತ್ತಿದೆ.", alerts: "ನೆರೆಹೊರೆಯ ನವೀಕರಣಗಳನ್ನು ಓದುತ್ತಿದೆ.", filter: "ವರದಿಗಳನ್ನು ಫಿಲ್ಟರ್ ಮಾಡುತ್ತಿದೆ.", unknown: "ಆದೇಶ ಅರ್ಥವಾಗಲಿಲ್ಲ. ವರದಿ, ಸ್ಥಿತಿ, ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಅಥವಾ ನವೀಕರಣ ಎಂದು ಹೇಳಿ.", changed: "ಧ್ವನಿ ಭಾಷೆಯನ್ನು ಕನ್ನಡಕ್ಕೆ ಬದಲಿಸಲಾಗಿದೆ.", demo: "ಅತಿಥಿ ಡೆಮೊ ಪ್ರಾರಂಭವಾಗುತ್ತಿದೆ.", category: "{category} ವರದಿಗಳನ್ನು ತೋರಿಸುತ್ತಿದೆ." },
    "te-IN": { button: "🎙 ఆదేశం చెప్పండి", listening: "వింటున్నాను… ఆదేశం చెప్పండి.", noSupport: "ఈ బ్రౌజర్‌లో వాయిస్ గుర్తింపు లేదు. పేజీ నియంత్రణలను ఉపయోగించండి.", retry: "ఆదేశం వినిపించలేదు. మైక్రోఫోన్ అనుమతి చూసి మళ్లీ ప్రయత్నించండి.", startError: "వాయిస్ ప్రారంభం కాలేదు. మైక్రోఫోన్ అనుమతి చూడండి.", report: "కొత్త ఫిర్యాదును తెరుస్తోంది.", track: "నివేదిక స్థితిని తెరుస్తోంది.", dashboard: "డాష్‌బోర్డ్ తెరుస్తోంది.", alerts: "పరిసరాల నవీకరణలను చదువుతోంది.", filter: "నివేదికలను వడపోస్తోంది.", unknown: "ఆదేశం అర్థం కాలేదు. ఫిర్యాదు, స్థితి, డాష్‌బోర్డ్ లేదా నవీకరణలు చెప్పండి.", changed: "వాయిస్ భాషను తెలుగుకు మార్చాను.", demo: "అతిథి డెమో ప్రారంభమవుతోంది.", category: "{category} నివేదికలను చూపిస్తోంది." },
    "ml-IN": { button: "🎙 കമാൻഡ് പറയൂ", listening: "കേൾക്കുന്നു… കമാൻഡ് പറയൂ.", noSupport: "ഈ ബ്രൗസറിൽ ശബ്ദ തിരിച്ചറിയൽ ലഭ്യമല്ല. പേജ് നിയന്ത്രണങ്ങൾ ഉപയോഗിക്കുക.", retry: "കമാൻഡ് കേട്ടില്ല. മൈക്രോഫോൺ അനുമതി പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക.", startError: "ശബ്ദം ആരംഭിച്ചില്ല. മൈക്രോഫോൺ അനുമതി പരിശോധിക്കുക.", report: "പുതിയ പരാതി തുറക്കുന്നു.", track: "റിപ്പോർട്ട് നില തുറക്കുന്നു.", dashboard: "ഡാഷ്ബോർഡ് തുറക്കുന്നു.", alerts: "പ്രദേശത്തെ അപ്‌ഡേറ്റുകൾ വായിക്കുന്നു.", filter: "റിപ്പോർട്ടുകൾ ഫിൽട്ടർ ചെയ്യുന്നു.", unknown: "കമാൻഡ് മനസ്സിലായില്ല. പരാതി, നില, ഡാഷ്ബോർഡ് അല്ലെങ്കിൽ അപ്‌ഡേറ്റുകൾ പറയൂ.", changed: "ശബ്ദ ഭാഷ മലയാളത്തിലാക്കി.", demo: "അതിഥി ഡെമോ ആരംഭിക്കുന്നു.", category: "{category} റിപ്പോർട്ടുകൾ കാണിക്കുന്നു." }
  };
  const VOICE_EXTRA_COPY = {
    "en-IN": { darkOn: "Dark mode is on.", lightOn: "Light mode is on.", localeFallback: "Retrying speech recognition in English (India)…" },
    "ta-IN": { darkOn: "இருண்ட பயன்முறை இயக்கப்பட்டுள்ளது.", lightOn: "ஒளி பயன்முறை இயக்கப்பட்டுள்ளது.", localeFallback: "ஆங்கிலம் (இந்தியா) மொழியில் மீண்டும் முயற்சிக்கிறது…" },
    "hi-IN": { darkOn: "डार्क मोड चालू है।", lightOn: "लाइट मोड चालू है।", localeFallback: "अंग्रेज़ी (भारत) में फिर कोशिश कर रहा है…" },
    "kn-IN": { darkOn: "ಡಾರ್ಕ್ ಮೋಡ್ ಆನ್ ಆಗಿದೆ.", lightOn: "ಲೈಟ್ ಮೋಡ್ ಆನ್ ಆಗಿದೆ.", localeFallback: "ಇಂಗ್ಲಿಷ್ (ಭಾರತ)ದಲ್ಲಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸುತ್ತಿದೆ…" },
    "te-IN": { darkOn: "డార్క్ మోడ్ ఆన్ అయింది.", lightOn: "లైట్ మోడ్ ఆన్ అయింది.", localeFallback: "ఇంగ్లీష్ (ఇండియా)లో మళ్లీ ప్రయత్నిస్తోంది…" },
    "ml-IN": { darkOn: "ഡാർക്ക് മോഡ് ഓണാണ്.", lightOn: "ലൈറ്റ് മോഡ് ഓണാണ്.", localeFallback: "ഇംഗ്ലീഷ് (ഇന്ത്യ)യിൽ വീണ്ടും ശ്രമിക്കുന്നു…" }
  };
  const COMMAND_PATTERNS = {
    report: /(report|complaint|problem|file|new issue|start report|pothole|garbage|குழி|புகார்|பிரச்சினை|kuzhi|kuppai|pugaar|shikayat|समस्या|शिकायत|gaddha|kachra|ದೂರು|ಸಮಸ್ಯೆ|gunta|చెత్త|ఫిర్యాదు|പരാതി|പ്രശ്നം|മാലിന്യം)/i,
    track: /(track|check status|status|tracking|நிலை|ஸ்டேட்டஸ்|புகார் நிலை|nilai|स्थिति|स्टेटस|ಸ್ಥಿತಿ|ವರದಿ ಸ್ಥಿತಿ|స్థితి|നില|സ്റ്റാറ്റസ്|റിപ്പോർട്ട് നില)/i,
    dashboard: /(open dashboard|dashboard|முகப்புப் பலகை|டாஷ்போர்டு|dashboard open|டாஷ்போர்டை திற|डैशबोर्ड|ಡ್ಯಾಶ್‌ಬೋರ್ಡ್|ಡ್ಯಾಶ್ಬೋರ್ಡ್|డాష్‌బోర్డ్|ഡാഷ്ബോർഡ്)/i,
    alerts: /(read|listen|show|updates|alerts|neighborhood|புதுப்பிப்பு|அறிவிப்பு|செய்தி|puduppippu|vaasikka|अपडेट|पढ़ो|सूचना|ನವೀಕರಣ|ಓದಿ|అప్‌డేట్|చదువు|അപ്‌ഡേറ്റ്|വായിക്കൂ)/i,
    filter: /(filter|show only|only|படி|வடிகட்டு|காட்டு|filter pann|छाँटो|फ़िल्टर|दिखाओ|ಫಿಲ್ಟರ್|ತೋರಿಸಿ|వడపో|చూపించు|ഫിൽട്ടർ|കാണിക്കൂ)/i,
    dark: /(dark mode|turn dark|enable dark|இருண்ட|डार्क|ಡಾರ್ಕ್|డార్క్|ഡാർക്ക്)/i,
    light: /(light mode|turn light|enable light|ஒளி|லைட்|लाइट|லைட் மோட்|ಲೈಟ್|లైట్|ലൈറ്റ്)/i,
    demo: /(start demo|guest login|demo login|judge demo)/i
  };
  const CATEGORY_TERMS = {
    pothole: /(pothole|road damage|குழி|சாலை பள்ளம்|kuzhi|gaddha|गड्ढा|ಗುಂಡಿ|ರಸ್ತೆ ಹಾಳು|గుంత|రోడ్డు గుంత|കുഴി)/i,
    garbage: /(garbage|trash|waste|குப்பை|kuppai|kachra|कचरा|ಕಸ|చెత్త|മാലിന്യം)/i,
    water_leakage: /(water|leak|தண்ணீர்|கசிவு|thanni|paani|पानी|ನೀರು|స్రావం|വെള്ളം)/i,
    streetlight: /(street ?light|lamp|electricity|விளக்கு|தெருவிளக்கு|vilakku|மின்சாரம்|लाइट|बत्ती|बिजली|ಬೀದಿ ದೀಪ|ವಿದ್ಯುತ್|వీధి దీపం|విద్యుత్|തെരുവ് വിളക്ക്|വൈദ്യുതി)/i,
    drainage: /(drain|drainage|sewage|வடிகால்|நீர் தேக்கம்|nali|नाली|ಚರಂಡಿ|డ్రైనేజీ|ഓട)/i
  };
  const CATEGORY_DISPLAY = {
    "en-IN": { pothole: "pothole / road damage", garbage: "garbage", water_leakage: "water leakage", streetlight: "streetlight", drainage: "drainage" },
    "ta-IN": { pothole: "சாலை பள்ளம்", garbage: "குப்பை", water_leakage: "தண்ணீர் கசிவு", streetlight: "தெருவிளக்கு", drainage: "வடிகால்" },
    "hi-IN": { pothole: "सड़क का गड्ढा", garbage: "कचरा", water_leakage: "पानी का रिसाव", streetlight: "स्ट्रीट लाइट", drainage: "नाली" },
    "kn-IN": { pothole: "ರಸ್ತೆಯ ಗುಂಡಿ", garbage: "ಕಸ", water_leakage: "ನೀರು ಸೋರಿಕೆ", streetlight: "ಬೀದಿ ದೀಪ", drainage: "ಚರಂಡಿ" },
    "te-IN": { pothole: "రోడ్డుపై గుంత", garbage: "చెత్త", water_leakage: "నీటి లీక్", streetlight: "వీధి దీపం", drainage: "డ్రైనేజీ" },
    "ml-IN": { pothole: "റോഡിലെ കുഴി", garbage: "മാലിന്യം", water_leakage: "വെള്ളം ചോർച്ച", streetlight: "തെരുവ് വിളക്ക്", drainage: "ഓട" }
  };

  function selectedVoiceLanguage() {
    const saved = window.OoruVoice && window.OoruVoice.getSelectedLanguage ? window.OoruVoice.getSelectedLanguage() : null;
    return VOICE_LANGUAGES.find(function (item) { return saved && item.code === saved.code; }) || VOICE_LANGUAGES[0];
  }
  function voiceText(key, values) {
    const locale = selectedVoiceLanguage().code;
    let message = VOICE_COPY[locale][key] || VOICE_EXTRA_COPY[locale] && VOICE_EXTRA_COPY[locale][key]
      || VOICE_COPY["en-IN"][key] || VOICE_EXTRA_COPY["en-IN"][key] || key;
    Object.keys(values || {}).forEach(function (name) { message = message.replace("{" + name + "}", values[name]); });
    return message;
  }
  function speakVoice(message, onEnd) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) { if (onEnd) onEnd(); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = selectedVoiceLanguage().code;
    const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
    const locale = utterance.lang.toLowerCase();
    utterance.voice = voices.find(function (voice) { return voice.lang.toLowerCase() === locale; })
      || voices.find(function (voice) { return voice.lang.toLowerCase().split("-")[0] === locale.split("-")[0]; }) || null;
    if (onEnd) utterance.onend = onEnd;
    try { window.speechSynthesis.speak(utterance); } catch (error) { if (onEnd) onEnd(); }
  }
  function matchVoiceCategory(command) {
    return Object.keys(CATEGORY_TERMS).find(function (key) { return CATEGORY_TERMS[key].test(command); }) || null;
  }
  function matchVoiceIntent(command) {
    const category = matchVoiceCategory(command);
    if (COMMAND_PATTERNS.demo.test(command)) return { intent: "demo" };
    if (COMMAND_PATTERNS.dark.test(command)) return { intent: "dark" };
    if (COMMAND_PATTERNS.light.test(command)) return { intent: "light" };
    if (COMMAND_PATTERNS.filter.test(command)) return { intent: "filter", category: category };
    const reportId = String(command).match(/(?:RPT|OV)[- ]?[A-Z0-9-]+/i);
    if (COMMAND_PATTERNS.track.test(command) || reportId) return { intent: "track", reportId: reportId ? reportId[0].replace(/ /g, "-").toUpperCase() : null };
    if (COMMAND_PATTERNS.alerts.test(command)) return { intent: "alerts" };
    if (COMMAND_PATTERNS.dashboard.test(command)) return { intent: "dashboard" };
    if (COMMAND_PATTERNS.report.test(command)) return { intent: "report" };
    return { intent: "unknown" };
  }
  function navigateVoice(target, message) {
    let done = false;
    const go = function () { if (done) return; done = true; window.location.href = target; };
    speakVoice(message, go);
    window.setTimeout(go, 1800);
  }
  function handleVoiceCommand(command) {
    const matched = matchVoiceIntent(command);
    const onDashboard = Boolean(document.getElementById("category-filter"));
    const onTracking = Boolean(document.getElementById("tracking-form"));
    if (matched.intent === "demo") {
      const demoButton = document.getElementById("judge-demo-login");
      if (demoButton) { demoButton.click(); return; }
      if (window.OoruVoice && window.OoruVoice.saveUser) window.OoruVoice.saveUser({ name: "Demo Commuter", contact: "9876543210", mobile: "9876543210", area: "Bengaluru / Chennai", email: "judge@ooruvoice.demo", accountId: "demo-commuter", isGuest: true });
      navigateVoice(/\/pages\//i.test(window.location.pathname) ? "dashboard.html" : "pages/dashboard.html", voiceText("demo")); return;
    }
    if (matched.intent === "dark" || matched.intent === "light") {
      window.OoruVoiceTheme.setTheme(matched.intent === "dark" ? "dark" : "light");
      speakVoice(voiceText(matched.intent === "dark" ? "darkOn" : "lightOn")); return;
    }
    if (matched.intent === "filter" || matched.intent === "alerts") {
      if (onDashboard) { window.dispatchEvent(new CustomEvent("ooruvoice:dashboard-command", { detail: matched })); return; }
      try { sessionStorage.setItem("ooruVoice.pendingDashboardCommand", JSON.stringify(matched)); } catch (error) { /* Navigation still works without storage. */ }
      navigateVoice(/\/pages\//i.test(window.location.pathname) ? "dashboard.html" : "pages/dashboard.html", voiceText(matched.intent === "filter" ? "filter" : "alerts")); return;
    }
    if (matched.intent === "track") {
      if (onTracking) { window.dispatchEvent(new CustomEvent("ooruvoice:tracking-command", { detail: { command: command } })); return; }
      const trackingPath = /\/pages\//i.test(window.location.pathname) ? "tracking.html" : "pages/tracking.html";
      navigateVoice(trackingPath + (matched.reportId ? "?reportId=" + encodeURIComponent(matched.reportId) : ""), voiceText("track")); return;
    }
    if (matched.intent === "dashboard") {
      if (onDashboard) { speakVoice(voiceText("dashboard")); return; }
      navigateVoice(/\/pages\//i.test(window.location.pathname) ? "dashboard.html" : "pages/dashboard.html", voiceText("dashboard")); return;
    }
    if (matched.intent === "report") {
      navigateVoice(/\/pages\//i.test(window.location.pathname) ? "report.html" : "pages/report.html", voiceText("report")); return;
    }
    speakVoice(voiceText("unknown"));
  }

  window.OoruVoiceVoice = {
    getLanguage: selectedVoiceLanguage,
    text: voiceText,
    speak: speakVoice,
    matchCategory: matchVoiceCategory,
    matchIntent: matchVoiceIntent,
    handleCommand: handleVoiceCommand,
    categoryLabel: function (key) { return CATEGORY_DISPLAY[selectedVoiceLanguage().code][key] || key; }
  };

  // Shared multilingual command bar mounted on every page that loads app.js.
  document.addEventListener("DOMContentLoaded", function () {
    if (document.getElementById("ooruvoice-global-voice")) return;
    const onPagesRoute = /\/pages\//i.test(window.location.pathname);
    const pagePrefix = onPagesRoute ? "" : "pages/";
    const bar = document.createElement("aside");
    bar.id = "ooruvoice-global-voice";
    bar.setAttribute("aria-label", "Voice assistant");
    bar.style.cssText = "position:fixed;z-index:10000;left:50%;bottom:14px;transform:translateX(-50%);display:flex;align-items:center;gap:8px;max-width:calc(100vw - 24px);padding:8px 10px;border-radius:999px;background:#123b43;color:#fff;box-shadow:0 8px 28px #0004;font:600 14px/1.35 system-ui,sans-serif";
    const selector = document.createElement("select");
    selector.id = "ooruvoice-command-language";
    selector.setAttribute("aria-label", "Voice command language");
    selector.style.cssText = "max-width:115px;border:1px solid #ffffff66;border-radius:999px;background:#fff;color:#123b43;padding:8px 9px;font:600 12px system-ui";
    VOICE_LANGUAGES.forEach(function (item) {
      const option = document.createElement("option"); option.value = item.code;
      option.textContent = item.label + " (" + item.code + ")"; selector.appendChild(option);
    });
    const button = document.createElement("button");
    button.type = "button"; button.textContent = voiceText("button");
    button.setAttribute("aria-label", "Start voice assistant");
    button.style.cssText = "border:0;border-radius:999px;background:#f1c75b;color:#182b2e;padding:9px 12px;font:700 13px system-ui;cursor:pointer;white-space:nowrap";
    const hint = document.createElement("span");
    hint.textContent = voiceText("listening"); hint.setAttribute("role", "status"); hint.setAttribute("aria-live", "polite");
    hint.style.cssText = "max-width:210px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
    bar.append(selector, button, hint); document.body.appendChild(bar);
    selector.value = selectedVoiceLanguage().code;

    function refreshVoiceSelector() {
      selector.value = selectedVoiceLanguage().code;
      button.textContent = voiceText("button");
    }
    selector.addEventListener("change", function () {
      const item = VOICE_LANGUAGES.find(function (language) { return language.code === selector.value; }) || VOICE_LANGUAGES[0];
      if (window.OoruVoice && window.OoruVoice.saveSelectedLanguage) window.OoruVoice.saveSelectedLanguage(item.code, item.label);
      hint.textContent = VOICE_COPY[item.code].changed;
      speakVoice(VOICE_COPY[item.code].changed);
    });
    window.addEventListener("ooruvoice:language-changed", refreshVoiceSelector);
    window.addEventListener("storage", function (event) { if (event.key === "ooruVoice.selectedLanguage") refreshVoiceSelector(); });
    button.addEventListener("click", function () {
      const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!Recognition) { hint.textContent = voiceText("noSupport"); speakVoice(voiceText("noSupport")); return; }
      const recognition = new Recognition();
      recognition.lang = selectedVoiceLanguage().code; recognition.continuous = false; recognition.interimResults = true;
      button.textContent = voiceText("listening"); hint.textContent = voiceText("listening");
      recognition.onresult = function (event) {
        const command = String(event.results[event.results.length - 1][0].transcript || "").trim();
        hint.textContent = command || voiceText("listening");
        if (event.results[event.results.length - 1].isFinal) {
          button.textContent = voiceText("button");
          handleVoiceCommand(command);
        }
      };
      recognition.onerror = function (event) {
        button.textContent = voiceText("button");
        if (event.error === "language-not-supported" && recognition.lang !== "en-IN") {
          hint.textContent = voiceText("localeFallback");
          const fallback = new Recognition(); fallback.lang = "en-IN"; fallback.continuous = false; fallback.interimResults = true;
          fallback.onresult = function (resultEvent) { const phrase = String(resultEvent.results[0][0].transcript || "").trim(); if (resultEvent.results[0].isFinal) handleVoiceCommand(phrase); };
          fallback.onerror = function () { hint.textContent = voiceText("retry"); speakVoice(voiceText("retry")); };
          try { fallback.start(); } catch (error) { hint.textContent = voiceText("startError"); speakVoice(voiceText("startError")); }
          return;
        }
        hint.textContent = voiceText("retry"); speakVoice(voiceText("retry"));
      };
      recognition.onend = function () { button.textContent = voiceText("button"); };
      try { recognition.start(); }
      catch (error) { button.textContent = voiceText("button"); hint.textContent = voiceText("startError"); speakVoice(voiceText("startError")); }
    });
    try {
      const pending = JSON.parse(sessionStorage.getItem("ooruVoice.pendingDashboardCommand") || "null");
      if (pending && document.getElementById("category-filter")) {
        sessionStorage.removeItem("ooruVoice.pendingDashboardCommand");
        window.setTimeout(function () { window.dispatchEvent(new CustomEvent("ooruvoice:dashboard-command", { detail: pending })); }, 0);
      }
    } catch (error) { /* Pending voice navigation is optional. */ }
  });
})();

const API_BASE_URL = window.OORUVOICE_API_BASE_URL
  || (window.location.hostname ? window.location.protocol + "//" + window.location.hostname + ":8000" : "http://127.0.0.1:8000");
const OFFICIAL_PORTAL_URL = "https://erp.chennaicorporation.gov.in/pgr/";

/* Shared browser storage helpers for OoruVoice pages. */
(function () {
  "use strict";

  const LANGUAGE_KEY = "ooruVoice.selectedLanguage";
  const DRAFT_KEY = "ooruVoice.draftReport";
  const ALLOWED_LANGUAGES = ["en-IN", "hi-IN", "ta-IN", "te-IN", "kn-IN", "ml-IN", "mr-IN", "bn-IN"];

  async function prepareOfficialPortalRelay(report) {
    if (!report || !report.id) throw new Error("A saved OoruVoice report ID is required.");

    // This creates a clearly marked local simulation reference. It does not contact a government portal.
    // Once an authorized backend endpoint is connected, replace the simulation below with:
    // return fetch(`${API_BASE_URL}/api/reports/${encodeURIComponent(report.id)}/escalate`, {
    //   method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(report)
    // });
    return {
      referenceId: "GCC-SIM-" + new Date().getFullYear() + "-" + String(Math.floor(Math.random() * 10000)).padStart(4, "0"),
      status: "Forwarded to Official Civic Portal (Prototype Relay)",
      simulated: true,
      createdAt: new Date().toISOString()
    };
  }

  function saveSelectedLanguage(code, label) {
    if (!ALLOWED_LANGUAGES.includes(code) || typeof label !== "string" || !label.trim()) {
      return false;
    }

    try {
      localStorage.setItem(LANGUAGE_KEY, JSON.stringify({ code: code, label: label.trim() }));
      window.dispatchEvent(new CustomEvent("ooruvoice:language-changed", { detail: { code: code, label: label.trim() } }));
      return true;
    } catch (error) {
      return false;
    }
  }

  function getSelectedLanguage() {
    try {
      const savedLanguage = localStorage.getItem(LANGUAGE_KEY);
      if (!savedLanguage) return null;

      const language = JSON.parse(savedLanguage);
      if (!language || !ALLOWED_LANGUAGES.includes(language.code) || typeof language.label !== "string") {
        return null;
      }
      return language;
    } catch (error) {
      return null;
    }
  }

  function saveDraftReport(draft) {
    if (!draft || typeof draft !== "object" || Array.isArray(draft)) return false;

    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      return true;
    } catch (error) {
      return false;
    }
  }

  function getDraftReport() {
    try {
      const savedDraft = localStorage.getItem(DRAFT_KEY);
      if (!savedDraft) return null;

      const draft = JSON.parse(savedDraft);
      return draft && typeof draft === "object" && !Array.isArray(draft) ? draft : null;
    } catch (error) {
      return null;
    }
  }

  function clearDraftReport() {
    try {
      localStorage.removeItem(DRAFT_KEY);
      return true;
    } catch (error) {
      return false;
    }
  }

  function selectLanguageAndContinue(code, label) {
    if (!saveSelectedLanguage(code, label)) return false;
    window.location.href = "report.html";
    return true;
  }

  window.OoruVoice = {
    saveSelectedLanguage: saveSelectedLanguage,
    getSelectedLanguage: getSelectedLanguage,
    saveDraftReport: saveDraftReport,
    getDraftReport: getDraftReport,
    clearDraftReport: clearDraftReport,
    selectLanguageAndContinue: selectLanguageAndContinue,
    officialPortalUrl: OFFICIAL_PORTAL_URL,
    prepareOfficialPortalRelay: prepareOfficialPortalRelay
  };

  document.addEventListener("DOMContentLoaded", function () {
    const languageCards = document.querySelectorAll("[data-language-code]");
    const errorMessage = document.getElementById("language-error");

    languageCards.forEach(function (card) {
      card.addEventListener("click", function () {
        const didContinue = selectLanguageAndContinue(
          card.dataset.languageCode,
          card.dataset.languageLabel
        );

        if (!didContinue && errorMessage) errorMessage.hidden = false;
      });
    });
  });
})();

/* Offline demo account creation, OTP screens, and password sign-in. */
(function () {
  "use strict";

  const ACCOUNTS_KEY = "ooruvoice_accounts";
  const CURRENT_USER_KEY = "ooruvoice_current_user";
  const OTP_LIFETIME_MS = 10 * 60 * 1000;

  document.addEventListener("DOMContentLoaded", function () {
    const loginForm = document.getElementById("existing-login-form");
    if (!loginForm) return;

    const judgeDemoButton = document.getElementById("judge-demo-login");
    if (judgeDemoButton) judgeDemoButton.addEventListener("click", function () {
      const profile = { name: "Demo Commuter", contact: "9876543210", mobile: "9876543210", area: "Bengaluru / Chennai", email: "judge@ooruvoice.demo", accountId: "demo-commuter", isGuest: true };
      if (window.OoruVoice && window.OoruVoice.saveUser(profile)) window.location.href = "pages/dashboard.html";
    });

    document.querySelectorAll("[data-password-toggle]").forEach(function (button) {
      const input = document.getElementById(button.dataset.passwordToggle);
      const openEye = button.querySelector(".password-eye-open");
      const closedEye = button.querySelector(".password-eye-off");
      if (!input || !openEye || !closedEye) return;

      button.addEventListener("click", function () {
        const showingPassword = input.type === "password";
        input.type = showingPassword ? "text" : "password";
        button.setAttribute("aria-pressed", String(showingPassword));
        button.setAttribute("aria-label", showingPassword ? "Hide password" : "Show password");
        openEye.hidden = showingPassword;
        closedEye.hidden = !showingPassword;
      });
    });

    const tabs = Array.from(document.querySelectorAll("[data-auth-tab]"));
    const views = {
      login: document.getElementById("login-view"),
      signup: document.getElementById("signup-view"),
      forgot: document.getElementById("forgot-view")
    };
    let signupDraft = null;
    let signupOtp = "";
    let signupOtpExpires = 0;
    let forgotAccountId = "";
    let forgotOtp = "";
    let forgotOtpExpires = 0;
    const validateLoginMobile = attachPhoneInput("login-identifier", "login-mobile-error", true);
    const validateSignupMobile = attachPhoneInput("signup-mobile", "signup-mobile-error", false);
    const validateForgotMobile = attachPhoneInput("forgot-identifier", "forgot-mobile-error", true);

    function readAccounts() {
      try {
        const accounts = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "[]");
        return Array.isArray(accounts) ? accounts : [];
      } catch (error) { return []; }
    }

    function writeAccounts(accounts) {
      try {
        localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
        return true;
      } catch (error) { return false; }
    }

    function setMessage(id, message) {
      const output = document.getElementById(id);
      if (!output) return;
      output.textContent = message;
      output.hidden = !message;
    }

    function openView(name) {
      Object.keys(views).forEach(function (key) {
        views[key].hidden = key !== name;
      });
      tabs.forEach(function (tab) {
        const active = tab.dataset.authTab === name;
        tab.setAttribute("aria-selected", String(active));
        tab.tabIndex = active ? 0 : -1;
      });
      setMessage("login-error", "");
      setMessage("signup-error", "");
      setMessage("forgot-error", "");
    }

    function normalizedEmail(value) { return String(value || "").trim().toLowerCase(); }
    function normalizedPhone(value) {
      let digits = String(value || "").replace(/\D/g, "");
      if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
      return digits;
    }
    function validPhone(value) {
      return /^[\d\s()+.-]+$/.test(String(value || "")) && /^[6-9]\d{9}$/.test(normalizedPhone(value));
    }
    function attachPhoneInput(inputId, errorId, allowEmail) {
      const input = document.getElementById(inputId);
      const error = document.getElementById(errorId);
      if (!input || !error) return null;
      function validate() {
        const value = input.value.trim();
        if (!value || (allowEmail && /[A-Za-z@]/.test(value))) {
          error.hidden = true;
          error.textContent = "";
          return true;
        }
        const valid = validPhone(value);
        error.textContent = valid ? "" : "Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.";
        error.hidden = valid;
        return valid;
      }
      input.addEventListener("input", function () {
        const value = input.value;
        if (!allowEmail || (/^[+\d]/.test(value) && !/[A-Za-z@]/.test(value))) {
          let digits = value.replace(/\D/g, "");
          if (digits.startsWith("91") && digits.length > 10) digits = digits.slice(2);
          input.value = digits.slice(0, 10);
        }
        validate();
      });
      input.addEventListener("blur", validate);
      return validate;
    }
    function validEmail(value) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim()); }
    function newOtp() { return String(100000 + Math.floor(Math.random() * 900000)); }

    function makePasswordSalt() {
      const bytes = new Uint8Array(16);
      window.crypto.getRandomValues(bytes);
      return Array.from(bytes).map(function (byte) { return byte.toString(16).padStart(2, "0"); }).join("");
    }

    async function hashPassword(password, salt) {
      if (!window.crypto || !window.crypto.subtle || !window.TextEncoder) {
        throw new Error("Secure password hashing needs a modern browser on localhost or HTTPS.");
      }
      const bytes = new TextEncoder().encode(salt + ":" + password);
      const digest = await window.crypto.subtle.digest("SHA-256", bytes);
      return Array.from(new Uint8Array(digest)).map(function (byte) {
        return byte.toString(16).padStart(2, "0");
      }).join("");
    }

    function setDemoOtp(bannerId, code) {
      const banner = document.getElementById(bannerId);
      banner.textContent = "Demo OTP: " + code + " — shown for local testing; no SMS or email is sent.";
      banner.hidden = false;
    }

    function findDuplicateAccount(email, mobile, accounts) {
      return accounts.find(function (account) {
        return normalizedEmail(account.email) === normalizedEmail(email)
          || normalizedPhone(account.mobile) === normalizedPhone(mobile);
      });
    }

    function accountToCurrentUser(account) {
      return {
        name: account.fullName,
        contact: account.email,
        email: account.email,
        mobile: account.mobile,
        area: account.ward || "",
        accountId: account.id,
        isGuest: false
      };
    }

    function signInAccount(account) {
      if (!window.OoruVoice || !window.OoruVoice.saveUser(accountToCurrentUser(account))) return false;
      return true;
    }

    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () { openView(tab.dataset.authTab); });
    });
    document.getElementById("forgot-password-link").addEventListener("click", function (event) {
      event.preventDefault();
      openView("forgot");
    });
    document.querySelectorAll("[data-return-login]").forEach(function (link) {
      link.addEventListener("click", function (event) {
        event.preventDefault();
        openView("login");
      });
    });

    loginForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      const identifier = document.getElementById("login-identifier").value.trim();
      const password = document.getElementById("login-password").value;
      if (!identifier.includes("@") && !validPhone(identifier)) {
        const error = document.getElementById("login-mobile-error");
        if (error) { error.textContent = "Enter a valid email address or a 10-digit Indian mobile number starting with 6, 7, 8, or 9."; error.hidden = false; }
        document.getElementById("login-identifier").focus();
        return;
      }
      const account = readAccounts().find(function (item) {
        return normalizedEmail(item.email) === normalizedEmail(identifier)
          || (validPhone(identifier) && normalizedPhone(item.mobile) === normalizedPhone(identifier));
      });
      if (!account) {
        setMessage("login-error", "We couldn’t find a local account with that email or mobile number. Create an account first.");
        return;
      }
      try {
        const passwordHash = await hashPassword(password, account.passwordSalt);
        if (passwordHash !== account.passwordHash) {
          setMessage("login-error", "That password doesn’t match this local demo account.");
          return;
        }
        if (!signInAccount(account)) {
          setMessage("login-error", "This browser couldn’t save your session. Please try again.");
          return;
        }
        window.location.href = "pages/dashboard.html";
      } catch (error) {
        setMessage("login-error", error.message || "Sign-in could not be completed in this browser.");
      }
    });

    document.getElementById("signup-form").addEventListener("submit", function (event) {
      event.preventDefault();
      const fullName = document.getElementById("signup-name").value.trim();
      const mobile = document.getElementById("signup-mobile").value.trim();
      const email = document.getElementById("signup-email").value.trim();
      const password = document.getElementById("signup-password").value;
      const ward = document.getElementById("signup-ward").value.trim();

      if (!validPhone(mobile)) {
        if (validateSignupMobile) validateSignupMobile();
        setMessage("signup-error", "Check the mobile number highlighted above.");
        document.getElementById("signup-mobile").focus();
        return;
      }
      const accounts = readAccounts();
      if (findDuplicateAccount(email, mobile, accounts)) {
        setMessage("signup-error", "You already have an account with this email/number. Please switch to Existing User Login.");
        return;
      }

      signupDraft = { fullName: fullName, mobile: normalizedPhone(mobile), email: email, password: password, ward: ward };
      signupOtp = newOtp();
      signupOtpExpires = Date.now() + OTP_LIFETIME_MS;
      setDemoOtp("signup-demo-otp", signupOtp);
      document.getElementById("signup-form").hidden = true;
      document.getElementById("signup-otp-step").hidden = false;
      setMessage("signup-error", "");
      document.getElementById("signup-otp").focus();
    });

    document.getElementById("signup-resend-otp").addEventListener("click", function () {
      if (!signupDraft) return;
      signupOtp = newOtp();
      signupOtpExpires = Date.now() + OTP_LIFETIME_MS;
      setDemoOtp("signup-demo-otp", signupOtp);
      setMessage("signup-error", "A new demo code is ready.");
    });

    document.getElementById("signup-verify-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      const entered = document.getElementById("signup-otp").value.trim();
      if (!signupDraft || Date.now() > signupOtpExpires || entered !== signupOtp) {
        setMessage("signup-error", Date.now() > signupOtpExpires ? "That demo code expired. Resend a new code." : "That code doesn’t match. Check the demo OTP and try again.");
        return;
      }
      const accounts = readAccounts();
      if (findDuplicateAccount(signupDraft.email, signupDraft.mobile, accounts)) {
        setMessage("signup-error", "You already have an account with this email/number. Please switch to Existing User Login.");
        return;
      }
      try {
        const account = {
          id: "acct-" + Date.now().toString(36) + "-" + newOtp(),
          fullName: signupDraft.fullName,
          mobile: signupDraft.mobile,
          email: signupDraft.email,
          ward: signupDraft.ward,
          passwordSalt: makePasswordSalt(),
          createdAt: new Date().toISOString()
        };
        account.passwordHash = await hashPassword(signupDraft.password, account.passwordSalt);
        if (!writeAccounts(accounts.concat(account))) {
          setMessage("signup-error", "This browser couldn’t save the demo account. Please try again.");
          return;
        }
        if (!signInAccount(account)) {
          setMessage("signup-error", "The account was saved, but this browser couldn’t start the session. Try Existing User Login.");
          return;
        }
        window.location.href = "pages/dashboard.html";
      } catch (error) {
        setMessage("signup-error", error.message || "Account creation could not be completed in this browser.");
      }
    });

    document.getElementById("forgot-send-form").addEventListener("submit", function (event) {
      event.preventDefault();
      const identifier = document.getElementById("forgot-identifier").value.trim();
      if (!identifier.includes("@") && !validPhone(identifier)) {
        const error = document.getElementById("forgot-mobile-error");
        if (error) { error.textContent = "Enter a valid email address or a 10-digit Indian mobile number starting with 6, 7, 8, or 9."; error.hidden = false; }
        document.getElementById("forgot-identifier").focus();
        return;
      }
      const account = readAccounts().find(function (item) {
        return normalizedEmail(item.email) === normalizedEmail(identifier)
          || (validPhone(identifier) && normalizedPhone(item.mobile) === normalizedPhone(identifier));
      });
      if (!account) {
        setMessage("forgot-error", "No local account matched that email or mobile number.");
        return;
      }
      forgotAccountId = account.id;
      forgotOtp = newOtp();
      forgotOtpExpires = Date.now() + OTP_LIFETIME_MS;
      setDemoOtp("forgot-demo-otp", forgotOtp);
      document.getElementById("forgot-send-form").hidden = true;
      document.getElementById("forgot-reset-form").hidden = false;
      document.getElementById("reset-password").focus();
      setMessage("forgot-error", "");
    });

    document.getElementById("forgot-resend-otp").addEventListener("click", function () {
      if (!forgotAccountId) return;
      forgotOtp = newOtp();
      forgotOtpExpires = Date.now() + OTP_LIFETIME_MS;
      setDemoOtp("forgot-demo-otp", forgotOtp);
      setMessage("forgot-error", "A new demo code is ready.");
    });

    document.getElementById("forgot-reset-form-inner").addEventListener("submit", async function (event) {
      event.preventDefault();
      const entered = document.getElementById("forgot-otp").value.trim();
      if (!forgotAccountId || Date.now() > forgotOtpExpires || entered !== forgotOtp) {
        setMessage("forgot-error", Date.now() > forgotOtpExpires ? "That demo code expired. Resend a new code." : "That code doesn’t match. Check the demo OTP and try again.");
        return;
      }
      const accounts = readAccounts();
      const index = accounts.findIndex(function (item) { return item.id === forgotAccountId; });
      if (index < 0) {
        setMessage("forgot-error", "That local account is no longer available.");
        return;
      }
      try {
        accounts[index].passwordSalt = makePasswordSalt();
        accounts[index].passwordHash = await hashPassword(document.getElementById("reset-password").value, accounts[index].passwordSalt);
        if (!writeAccounts(accounts)) {
          setMessage("forgot-error", "This browser couldn’t save the new password. Please try again.");
          return;
        }
        document.getElementById("login-identifier").value = accounts[index].email;
        document.getElementById("login-password").value = "";
        document.getElementById("forgot-send-form").hidden = false;
        document.getElementById("forgot-reset-form").hidden = true;
        openView("login");
        setMessage("login-error", "Password updated in this browser. Sign in with your new password.");
      } catch (error) {
        setMessage("forgot-error", error.message || "Password reset could not be completed in this browser.");
      }
    });
  });
})();

/* Local-only citizen sign-in and protected report flow. */
(function () {
  "use strict";

  const USER_KEY = "ooruvoice_current_user";

  function saveUser(user) {
    if (!user || typeof user.name !== "string" || !user.name.trim()) return false;
    if (!user.isGuest && (typeof user.contact !== "string" || !user.contact.trim())) return false;
    const safeUser = {
      name: user.name.trim(),
      contact: typeof user.contact === "string" ? user.contact.trim() : "",
      area: typeof user.area === "string" ? user.area.trim() : "",
      isGuest: Boolean(user.isGuest),
      signedInAt: user.signedInAt || new Date().toISOString(),
      accountId: user.accountId || "",
      email: typeof user.email === "string" ? user.email : "",
      mobile: typeof user.mobile === "string" ? user.mobile : ""
    };
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(safeUser));
      return true;
    } catch (error) { return false; }
  }

  function getUser() {
    try {
      const value = localStorage.getItem(USER_KEY);
      if (!value) return null;
      const user = JSON.parse(value);
      if (!user || typeof user.name !== "string" || !user.name.trim()) return null;
      if (!user.isGuest && (typeof user.contact !== "string" || !user.contact.trim())) return null;
      return user;
    } catch (error) { return null; }
  }

  function clearUser() {
    try {
      localStorage.removeItem(USER_KEY);
      return true;
    } catch (error) { return false; }
  }

  function loginPath() {
    return "../index.html";
  }

  function protectReportingPage() {
    if (/\/pages\/login\.html$/i.test(window.location.pathname)) {
      if (document.body) document.body.hidden = true;
      window.location.replace("../index.html");
      return;
    }
    const isProtected = /\/pages\/(dashboard|language|report|review)\.html$/i.test(window.location.pathname);
    if (isProtected && !getUser()) {
      if (document.body) document.body.hidden = true;
      window.location.replace(loginPath());
      return;
    }
    if (/\/pages\/language\.html$/i.test(window.location.pathname) && getUser()) {
      window.location.replace("report.html");
    }
  }

  function updateNavigation() {
    const existingAuthArea = document.querySelector(".nav-auth");
    if (existingAuthArea) existingAuthArea.remove();
    const homeAction = document.getElementById("home-report-action");
    if (homeAction) {
      const user = getUser();
      homeAction.href = user ? "pages/language.html" : "pages/login.html";
      homeAction.innerHTML = user
        ? 'Report a Problem <span aria-hidden="true">→</span>'
        : 'Login to Report <span aria-hidden="true">→</span>';
    }
  }

  window.OoruVoice = Object.assign(window.OoruVoice || {}, {
    saveUser: saveUser,
    getUser: getUser,
    clearUser: clearUser
  });

  protectReportingPage();

  document.addEventListener("DOMContentLoaded", function () {
    updateNavigation();

    const loginForm = document.getElementById("login-form");
    const loginError = document.getElementById("login-error");
    if (!loginForm) return;

    const nameInput = document.getElementById("login-name");
    const contactInput = document.getElementById("login-contact");
    const areaInput = document.getElementById("login-area");

    loginForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!nameInput.value.trim()) {
        loginError.textContent = "Enter your name, or choose Continue as Guest.";
        loginError.hidden = false;
        nameInput.focus();
        return;
      }
      const contact = contactInput.value.trim();
      const emailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
      const digits = contact.replace(/\D/g, "");
      const phoneIsValid = digits.length >= 10 && digits.length <= 15;
      if (!emailIsValid && !phoneIsValid) {
        loginError.textContent = "Enter a valid email address or a mobile number with 10–15 digits.";
        loginError.hidden = false;
        contactInput.focus();
        return;
      }
      if (!saveUser({ name: nameInput.value, contact: contact, area: areaInput.value, isGuest: false })) {
        loginError.textContent = "We couldn’t save your sign-in in this browser. Please try again.";
        loginError.hidden = false;
        return;
      }
      window.location.href = "language.html";
    });

    loginForm.addEventListener("input", function () { loginError.hidden = true; });
    document.getElementById("continue-guest").addEventListener("click", function () {
      if (!saveUser({ name: "Guest", contact: "", area: "", isGuest: true })) {
        loginError.textContent = "We couldn’t save your guest session in this browser. Please try again.";
        loginError.hidden = false;
        return;
      }
      window.location.href = "language.html";
    });
  });
})();
