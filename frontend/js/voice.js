/* Searchable language, speech input, map locking, and user-approved submission. */
(function () {
  "use strict";

  const CHENNAI_START = [13.0827, 80.2707];
  const REPORTS_KEY = "ooruVoice.sampleReports";
  const LANGUAGES = [
    { code: "en-IN", label: "English" },
    { code: "hi-IN", label: "हिन्दी" },
    { code: "ta-IN", label: "தமிழ்" },
    { code: "te-IN", label: "తెలుగు" },
    { code: "kn-IN", label: "ಕನ್ನಡ" },
    { code: "ml-IN", label: "മലയാളം" },
    { code: "mr-IN", label: "मराठी" },
    { code: "bn-IN", label: "বাংলা" }
  ];

  document.addEventListener("DOMContentLoaded", function () {
    const workspace = document.getElementById("report-workspace");
    if (!workspace) return;

    const search = document.getElementById("language-search");
    const options = document.getElementById("language-options");
    const selectionHint = document.getElementById("language-selection-hint");
    const selectedMessage = document.getElementById("selected-language-message");
    const workspaceLanguage = document.getElementById("workspace-language");
    const startButton = document.getElementById("start-recording");
    const stopButton = document.getElementById("stop-recording");
    const retryButton = document.getElementById("retry-recording");
    const status = document.getElementById("speech-status");
    const severityBadge = document.getElementById("severity-priority");
    const voiceConfirmStatus = document.getElementById("voice-confirmation-status");
    const reportText = document.getElementById("report-text");
    const areaLockCard = document.getElementById("spoken-area-lock");
    const areaLockText = document.getElementById("spoken-area-lock-text");
    const areaLockPortal = document.getElementById("spoken-area-portal");
    const editAreaButton = document.getElementById("edit-spoken-area");
    const category = document.getElementById("report-category");
    const address = document.getElementById("report-address");
    const locationMessage = document.getElementById("location-message");
    const locationError = document.getElementById("location-error");
    const duplicateWarning = document.getElementById("duplicate-warning");
    const photoEvidencePanel = document.getElementById("photo-evidence-panel");
    const photoInput = document.getElementById("photo-evidence-input");
    const photoPreview = document.getElementById("photo-evidence-preview");
    const photoThumbnail = document.getElementById("photo-evidence-thumbnail");
    const photoStatus = document.getElementById("photo-evidence-status");
    const removePhotoButton = document.getElementById("remove-photo-evidence");
    const locationActiveBadge = document.getElementById("location-active-badge");
    const recordingPrerequisiteNote = document.getElementById("recording-prerequisite-note");
    const mapLoadError = document.getElementById("map-load-error");
    const useLocationButton = document.getElementById("use-location");
    const lockButton = document.getElementById("lock-location");
    const unlockButton = document.getElementById("change-location-button");
    const submitButton = document.getElementById("submit-complaint");
    const submitError = document.getElementById("submit-error");
    const reportCard = document.querySelector(".report-workspace .report-card");
    const confirmation = document.getElementById("report-confirmation");
    const permissionCard = document.getElementById("portal-permission-card");
    const permissionStatus = document.getElementById("permission-action-status");
    const approvePortalButton = document.getElementById("approve-portal-submit");
    const cancelPortalButton = document.getElementById("cancel-portal-submit");
    const offlineActions = document.getElementById("portal-offline-actions");

    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    let language = null;
    let recognition = null;
    let isListening = false;
    let manuallyEdited = false;
    let map = null;
    let marker = null;
    let selectedPoint = null;
    let lockedLocation = null;
    let deviceGPSPoint = null;
    let photoEvidence = null;
    let photoPreviewUrl = "";
    let isProcessingPhoto = false;
    let photoReadToken = 0;
    let activePortalReport = null;
    let portalPermissionState = "none";
    let parsedVoice = false;
    let parsedVoiceResult = null;
    let duplicateVoiceOffered = false;
    let areaMetadata = { spoken_area: null, ward_or_zone: null, city: null, location_source: null, municipal_portal_name: null, municipal_portal_url: null };
    let nearbyComplaints = [];

    function localVoiceParse(transcript) {
      const text = transcript.toLowerCase();
      const rules = [
        ["Streetlight Outage", "Streetlight", /street.?light|light.*(off|not|work|aagala)|vela aagala/],
        ["Waterlogging / Drainage", "Blocked drainage", /waterlog|flood|drain|manhole|stagnant|overflow/],
        ["Traffic Signal / Signage", "Other", /signal|signage|sign board/],
        ["Garbage / Obstruction", "Garbage accumulation", /garbage|trash|waste|rubbish|debris/],
        ["Pothole / Road Damage", "Pothole / Road damage", /pothole|road damage|road broken|kuzhi/]
      ];
      const match = rules.find(function (rule) { return rule[2].test(text); });
      const placeMatch = transcript.match(/(?:near|at|in|around|on)\s+([\w .'-]+?)(?:\s+(?:has|is|there|big|with|and)\b|[,.;]|$)/i);
      const suffixPlace = transcript.match(/([\w][\w .'-]{1,90}?)\s*[-–]\s*la\b/i);
      const issuePosition = transcript.search(/\b(?:pothole|street.?light|light|drain|garbage|trash|signal|flood|waterlogging|broken)\b/i);
      const beforeIssue = issuePosition > 0 ? transcript.slice(0, issuePosition).replace(/\b(?:there is|there's|a|an|the|issue|problem|near|at|in|on)\b/gi, " ").trim() : "";
      const landmark = placeMatch ? placeMatch[1].trim() : suffixPlace ? suffixPlace[1].replace(/\b(?:street.?light|pothole|broken|issue|problem|near|at|in|on)\b/gi, " ").trim() : beforeIssue;
      const questions = {
        "ta-IN": ["சாலையில் என்ன பிரச்சினை தெரிகிறது?", "இந்தப் பிரச்சினை எந்தத் தெரு அல்லது இடத்திற்கு அருகில் உள்ளது?"],
        "kn-IN": ["ರಸ್ತೆಯಲ್ಲಿ ಯಾವ ಸಮಸ್ಯೆ ಕಾಣುತ್ತಿದೆ?", "ಈ ಸಮಸ್ಯೆ ಯಾವ ರಸ್ತೆ ಅಥವಾ ಸ್ಥಳದ ಬಳಿ ಇದೆ?"],
        "hi-IN": ["सड़क पर आपको क्या समस्या दिख रही है?", "यह समस्या किस सड़क या जगह के पास है?"],
        "te-IN": ["రోడ్డుపై మీరు ఏ సమస్యను చూస్తున్నారు?", "ఈ సమస్య ఏ వీధి లేదా ప్రాంతం దగ్గర ఉంది?"],
        "ml-IN": ["റോഡിൽ എന്ത് പ്രശ്നമാണ് കാണുന്നത്?", "ഈ പ്രശ്നം ഏത് വഴിയുടെയോ സ്ഥലത്തിന്റെയോ സമീപമാണ്?"]
      }[language && language.code] || ["What problem are you seeing on the road?", "Which street or landmark is this issue near?"];
      return {
        category: match ? match[0] : "Pothole / Road Damage",
        localCategory: match ? match[1] : "Pothole / Road damage",
        landmark: landmark,
        clean_english_summary: "A " + (match ? match[0].toLowerCase() : "civic issue") + " issue has been reported" + (landmark ? " near " + landmark : "") + ".",
        severity: /open manhole|live wire|fallen tree|major flood|broken (traffic )?signal/i.test(text) ? "High" : "Medium",
        needs_followup: !match || !landmark && !(lockedLocation && lockedLocation.point),
        followup_question: !match ? questions[0] : questions[1],
        spoken_confirmation: "Say Confirm to submit or Cancel to edit."
      };
    }

    async function parseVoiceTranscript(transcript, followupTurn) {
      if (!transcript || transcript.trim().length < 3) {
        setSpeechStatus("I didn't catch that clearly—please repeat the street name and issue.", "error");
        return;
      }
      let parsed;
      try {
        const response = await fetch(API_BASE_URL + "/api/ai/parse-voice", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ transcript: transcript, language: language.code,
            latitude: deviceGPSPoint && deviceGPSPoint.lat, longitude: deviceGPSPoint && deviceGPSPoint.lng })
        });
        if (!response.ok) throw new Error("parse failed");
        parsed = await response.json();
      } catch (error) { parsed = localVoiceParse(transcript); }
      if (!parsed.spoken_area && parsed.landmark) {
        try {
          const resolved = await fetch(API_BASE_URL + "/api/ai/resolve-area", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ spoken_area: parsed.landmark })
          });
          if (resolved.ok) parsed = Object.assign({}, parsed, await resolved.json());
        } catch (error) {
          parsed.spoken_area = parsed.landmark;
          parsed.location_source = "Spoken Area Lock";
        }
      }
      if (parsed.needs_followup && (followupTurn || 0) < 2) {
        const question = parsed.followup_question || "Which street or landmark is this issue near?";
        setSpeechStatus(question, "listening");
        speak(question, function () { listenForFollowup(transcript, followupTurn || 0); });
        return;
      }
      const categoryMap = {
        "Pothole / Road Damage": "Pothole / Road damage",
        "Streetlight Outage": "Streetlight",
        "Waterlogging / Drainage": "Blocked drainage",
        "Traffic Signal / Signage": "Other",
        "Garbage / Obstruction": "Garbage accumulation"
      };
      category.value = parsed.localCategory || categoryMap[parsed.category] || category.value || "Pothole / Road damage";
      address.value = parsed.spoken_area || parsed.landmark || address.value;
      reportText.value = parsed.clean_english_summary || transcript;
      severityBadge.textContent = parsed.severity + " Priority";
      severityBadge.className = "severity-badge severity-" + String(parsed.severity || "Medium").toLowerCase();
      severityBadge.hidden = false;
      parsedVoice = true;
      parsedVoiceResult = parsed;
      areaMetadata = {
        spoken_area: parsed.spoken_area || parsed.landmark || null,
        ward_or_zone: parsed.ward_or_zone || null,
        city: parsed.city || null,
        location_source: parsed.location_source || (parsed.spoken_area ? "Spoken Area Lock" : null),
        municipal_portal_name: parsed.municipal_portal_name || null,
        municipal_portal_url: parsed.municipal_portal_url || null
      };
      category.dispatchEvent(new Event("change", { bubbles: true }));
      updateSubmitVisibility();
      if (areaMetadata.spoken_area) {
        const lat = Number(parsed.resolved_lat), lng = Number(parsed.resolved_lng);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          const point = { lat: lat, lng: lng };
          if (map) map.setView(point, 16);
          placePin(point);
          confirmLocation(point, "Spoken Area Lock");
        } else {
          lockSpokenAreaWithoutCoordinates();
          finishVoiceReview(parsed);
        }
        return;
      }
      if (!lockedLocation && navigator.geolocation) {
        setSpeechStatus("Getting your current location to attach to the report…", "listening");
        navigator.geolocation.getCurrentPosition(function (position) {
          const point = { lat: position.coords.latitude, lng: position.coords.longitude };
          deviceGPSPoint = point;
          if (map) map.setView(point, 17);
          placePin(point); confirmLocation(point, "gps");
        }, function () {
          finishVoiceReview(parsed);
        }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
        return;
      }
      finishVoiceReview(parsed);
    }

    function finishVoiceReview(parsed) {
      const locationClause = address.value ? " near " + address.value : "";
      const readyMessage = lockedLocation
        ? "Ready to report " + (parsed.category || "this issue") + locationClause + ". Say Confirm to submit, say Change location to followed by a landmark to edit, or say Cancel."
        : "I have the issue details, but need your location before submitting. Allow location access or confirm a map pin, then say Confirm.";
      setSpeechStatus(readyMessage, "success");
      if (lockedLocation) {
        refreshDuplicateCheck().then(function () {
          offerVoiceDuplicate(function () { speak(readyMessage, beginVoiceConfirmation); });
        });
      }
      else speak(readyMessage);
    }

    function renderAreaLock() {
      if (!areaLockCard || !areaMetadata.spoken_area) { if (areaLockCard) areaLockCard.hidden = true; return; }
      const sourceLabel = areaMetadata.location_source === "Spoken Area Lock" ? "Detected from Voice" : (areaMetadata.location_source === "Manual Location" ? "Edited manually" : "Device GPS");
      areaLockText.textContent = areaMetadata.spoken_area + " (" + sourceLabel + ")";
      areaLockPortal.textContent = areaMetadata.municipal_portal_name
        ? "Matched municipal portal: " + areaMetadata.municipal_portal_name
        : "Municipal portal will be selected from the resolved city.";
      areaLockPortal.href = areaMetadata.municipal_portal_url || "#";
      areaLockPortal.hidden = !areaMetadata.municipal_portal_url;
      areaLockCard.hidden = false;
    }

    function lockSpokenAreaWithoutCoordinates() {
      lockedLocation = {
        point: null, address: areaMetadata.spoken_area,
        spoken_area: areaMetadata.spoken_area, ward_or_zone: areaMetadata.ward_or_zone,
        city: areaMetadata.city, location_source: "Spoken Area Lock",
        municipal_portal_name: areaMetadata.municipal_portal_name,
        municipal_portal_url: areaMetadata.municipal_portal_url
      };
      address.value = areaMetadata.spoken_area;
      updateMapLock(true); locationActiveBadge.hidden = false;
      locationMessage.textContent = "Spoken area locked. Coordinates could not be resolved, so your device GPS was not substituted.";
      locationMessage.dataset.state = "info";
      renderAreaLock(); refreshDuplicateCheck(); updateSubmitVisibility();
    }

    function speak(message, onEnd) {
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) { if (onEnd) onEnd(); return; }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(message);
      utterance.lang = language ? language.code : "en-IN";
      if (onEnd) utterance.onend = onEnd;
      window.speechSynthesis.speak(utterance);
    }

    function listenForFollowup(originalTranscript, turn) {
      if (!Recognition) { setSpeechStatus("Voice input is unavailable. You can enter the missing detail manually.", "error"); return; }
      const followup = new Recognition(); followup.lang = language.code; followup.continuous = false; followup.interimResults = false;
      voiceConfirmStatus.hidden = false; voiceConfirmStatus.textContent = "Listening for the missing issue detail…";
      followup.onresult = function (event) {
        const answer = event.results[0][0].transcript.trim();
        reportText.value = (originalTranscript + " " + answer).trim();
        parseVoiceTranscript(reportText.value, turn + 1);
      };
      followup.onerror = function () { setSpeechStatus("I didn't catch that. Please repeat the issue or landmark.", "error"); };
      try { followup.start(); } catch (error) { setSpeechStatus("Voice input could not restart. Please use the microphone button.", "error"); }
    }

    function beginVoiceConfirmation() {
      if (!Recognition || !parsedVoice) return;
      const CommandRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const command = new CommandRecognition(); command.lang = language.code; command.continuous = false; command.interimResults = false;
      voiceConfirmStatus.hidden = false; voiceConfirmStatus.textContent = "Listening for 'Confirm'... (5 seconds)";
      command.onresult = async function (event) {
        const spoken = event.results[0][0].transcript.trim();
        const normalized = spoken.toLowerCase();
        const locationChange = spoken.match(/change (?:location|landmark) to\s+(.+)/i);
        if (locationChange) {
          address.value = locationChange[1].trim().replace(/[.!?]+$/, "");
          try {
            const response = await fetch(API_BASE_URL + "/api/ai/resolve-area", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ spoken_area: address.value }) });
            if (response.ok) {
              const resolved = await response.json();
              areaMetadata = { spoken_area: resolved.spoken_area || address.value, ward_or_zone: resolved.ward_or_zone || null, city: resolved.city || null, location_source: "Spoken Area Lock", municipal_portal_name: resolved.municipal_portal_name || null, municipal_portal_url: resolved.municipal_portal_url || null };
              address.value = areaMetadata.spoken_area;
              const lat = Number(resolved.resolved_lat), lng = Number(resolved.resolved_lng);
              if (Number.isFinite(lat) && Number.isFinite(lng)) { const point = { lat: lat, lng: lng }; if (map) map.setView(point, 16); placePin(point); const savedParsed = parsedVoiceResult; parsedVoiceResult = null; confirmLocation(point, "Spoken Area Lock"); parsedVoiceResult = savedParsed; }
              else lockSpokenAreaWithoutCoordinates();
            }
          } catch (error) { areaMetadata.spoken_area = address.value; areaMetadata.location_source = "Spoken Area Lock"; lockSpokenAreaWithoutCoordinates(); }
          voiceConfirmStatus.textContent = "Location updated. Confirming the report again.";
          duplicateVoiceOffered = false;
          refreshDuplicateCheck();
          const recap = "Ready to report " + category.options[category.selectedIndex].text + " near " + address.value + ". Say Confirm to submit, say Change location to followed by a landmark, or say Cancel.";
          setSpeechStatus(recap, "success"); speak(recap, beginVoiceConfirmation); return;
        }
        if (/\b(confirm|yes|submit)\b/.test(normalized)) { voiceConfirmStatus.textContent = "Confirmed. Submitting your report…"; submitButton.click(); }
        else if (/cancel/i.test(spoken)) { voiceConfirmStatus.textContent = "Cancelled. You can edit the report and use Submit Complaint."; }
        else voiceConfirmStatus.textContent = "I didn't hear Confirm or Cancel. You can edit and submit manually.";
      };
      command.onerror = function () { voiceConfirmStatus.textContent = "Voice confirmation unavailable. Use Submit Complaint when ready."; };
      command.onend = function () { if (voiceConfirmStatus.textContent.indexOf("Listening") === 0) voiceConfirmStatus.textContent = "Listening ended. Use Submit Complaint when ready."; };
      try { command.start(); window.setTimeout(function () { try { command.stop(); } catch (error) {} }, 5000); } catch (error) { voiceConfirmStatus.textContent = "Voice confirmation unavailable. Use Submit Complaint when ready."; }
    }

    function setSpeechStatus(message, state) {
      status.textContent = message;
      status.dataset.state = state || "info";
    }

    function focusReportText() {
      reportText.focus();
      reportText.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    function updateSubmitVisibility() {
      submitButton.hidden = !(
        reportText.value.trim()
        && category.value
        && lockedLocation
      );
      submitButton.disabled = isProcessingPhoto;
    }

    function showLocationMessage(message, state) {
      locationMessage.textContent = message;
      locationMessage.dataset.state = state || "info";
    }

    function updatePrerequisites() {
      const ready = Boolean(language);
      startButton.disabled = isListening || !ready || !Recognition;
      retryButton.disabled = isListening || !ready || !Recognition;
      recordingPrerequisiteNote.hidden = ready;
      useLocationButton.disabled = !category.value || Boolean(lockedLocation) || !map;
      lockButton.disabled = !category.value || !selectedPoint || Boolean(lockedLocation) || !map;
    }

    function setListening(listening) {
      isListening = listening;
      updatePrerequisites();
      stopButton.disabled = !listening;
      startButton.classList.toggle("is-listening", listening);
    }

    function focusFallbackWithMessage(message) {
      setSpeechStatus(message, "error");
      focusReportText();
    }

    function makeRecognition() {
      if (!Recognition || !language) return null;
      try {
        const speech = new Recognition();
        speech.lang = language.code;
        speech.continuous = true;
        speech.interimResults = true;
        speech.onstart = function () {
          manuallyEdited = false;
          setListening(true);
          setSpeechStatus("Listening…", "listening");
        };
        speech.onresult = function (event) {
          let finalText = "";
          let interimText = "";
          for (let index = 0; index < event.results.length; index += 1) {
            const result = event.results[index];
            if (result.isFinal) finalText += result[0].transcript + " ";
            else interimText += result[0].transcript + " ";
          }
          if (!manuallyEdited) reportText.value = (finalText + interimText).trim();
          updateSubmitVisibility();
        };
        speech.onerror = function (event) {
          setListening(false);
          const messages = {
            "not-allowed": "Microphone permission was not granted. You can type your report below.",
            "service-not-allowed": "Speech recognition is blocked here. You can type your report below.",
            "no-speech": "No speech was heard. Try again or type your report below.",
            "network": "Speech recognition had a network problem. Try again or type your report below.",
            "audio-capture": "No microphone was found. You can type your report below.",
            "language-not-supported": "Voice input does not support this language here. You can type your report below."
          };
          focusFallbackWithMessage(messages[event.error] || "Voice input stopped. Try again or type your report below.");
        };
        speech.onend = function () {
          setListening(false);
          if (reportText.value.trim()) parseVoiceTranscript(reportText.value.trim());
          else if (status.dataset.state === "listening") setSpeechStatus("I didn't catch that clearly—please repeat the street name and issue.", "error");
        };
        return speech;
      } catch (error) { return null; }
    }

    function startListening(clearText) {
      if (!language) return;
      if (!Recognition) {
        focusFallbackWithMessage("Voice is not available in this browser. You can type your report below.");
        return;
      }
      if (clearText) reportText.value = "";
      recognition = makeRecognition();
      if (!recognition) {
        focusFallbackWithMessage("Voice could not start. You can type your report below.");
        return;
      }
      try {
        recognition.start();
        setSpeechStatus("Starting microphone…", "info");
      } catch (error) {
        setListening(false);
        focusFallbackWithMessage("Voice could not start. Try again or type your report below.");
      }
    }

    function initMap() {
      if (map) return;
      if (!window.L) {
        mapLoadError.hidden = false;
        useLocationButton.disabled = true;
        showLocationMessage("The map could not load. Check your connection and reload this page.", "error");
        return;
      }
      try {
        map = window.L.map("report-map", { scrollWheelZoom: false }).setView(CHENNAI_START, 12);
        window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }).addTo(map);
        map.on("click", function (event) {
          if (lockedLocation) return;
          placePin(event.latlng);
        });
      } catch (error) {
        map = null;
      }
      if (!map) {
        mapLoadError.hidden = false;
        useLocationButton.disabled = true;
        showLocationMessage("The map could not load. Check your connection and reload this page.", "error");
      }
    }

    function placePin(point) {
      selectedPoint = { lat: point.lat, lng: point.lng };
      document.getElementById("coordinates-text").textContent = selectedPoint.lat.toFixed(5) + ", " + selectedPoint.lng.toFixed(5);
      document.getElementById("coordinates-row").hidden = false;
      if (!marker) {
        marker = window.L.marker(point, { draggable: true }).addTo(map);
        marker.bindPopup("Issue location — drag to adjust");
        marker.on("dragend", function (event) {
          if (!lockedLocation) placePin(event.target.getLatLng());
        });
      } else {
        marker.setLatLng(point);
      }
      showLocationMessage("Pin placed. Drag it to adjust, then enter the area or landmark.", "success");
      locationError.hidden = true;
      updatePrerequisites();
    }

    function normalizeCategory(value) {
      const categoryName = String(value || "").trim().toLocaleLowerCase().replace(/\s+/g, " ");
      if (["streetlight", "streetlight / electricity", "electricity / streetlight"].includes(categoryName)) {
        return "streetlight / electricity";
      }
      return categoryName;
    }

    function getStoredComplaints() {
      let reports = window.OoruVoiceReports && window.OoruVoiceReports.getStoredReports
        ? window.OoruVoiceReports.getStoredReports()
        : [];
      ["sampleReports", REPORTS_KEY].forEach(function (key) {
        try {
          const parsed = JSON.parse(localStorage.getItem(key) || "[]");
          if (Array.isArray(parsed)) reports = reports.concat(parsed);
        } catch (error) {
          // Ignore malformed browser storage and keep any valid stored reports.
        }
      });
      const uniqueReports = new Map();
      reports.forEach(function (report) {
        if (!report || typeof report !== "object") return;
        const identity = report.id ? String(report.id) : JSON.stringify(report);
        if (!uniqueReports.has(identity)) uniqueReports.set(identity, report);
      });
      return Array.from(uniqueReports.values());
    }

    function getReportPoint(report) {
      const location = report.location || report.coordinates || report;
      const latitude = Number(location.latitude ?? location.lat);
      const longitude = Number(location.longitude ?? location.lng);
      return Number.isFinite(latitude) && Number.isFinite(longitude)
        ? { lat: latitude, lng: longitude }
        : null;
    }

    function distanceMeters(first, second) {
      const radians = function (degrees) { return degrees * Math.PI / 180; };
      const latitude1 = radians(first.lat);
      const latitude2 = radians(second.lat);
      const deltaLatitude = latitude2 - latitude1;
      const deltaLongitude = radians(second.lng - first.lng);
      const a = Math.sin(deltaLatitude / 2) ** 2
        + Math.cos(latitude1) * Math.cos(latitude2) * Math.sin(deltaLongitude / 2) ** 2;
      return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    function findNearbyComplaints() {
      const targetCategory = normalizeCategory(category.value);
      const area = normalizeArea(areaMetadata.spoken_area || (lockedLocation && lockedLocation.address) || "");
      return getStoredComplaints().filter(function (report) {
        if (normalizeCategory(report.category || report.issue_type) !== targetCategory) return false;
        const point = getReportPoint(report);
        const distanceMatch = lockedLocation && lockedLocation.point && point && distanceMeters(lockedLocation.point, point) <= 500;
        const reportArea = normalizeArea(report.spoken_area || (report.location && (report.location.spoken_area || report.location.address)) || report.location_text || "");
        const areaTokens = area.split(" ").filter(function (token) { return token.length > 2; });
        const overlap = areaTokens.filter(function (token) { return reportArea.includes(token); });
        const areaMatch = area && reportArea && (reportArea.includes(area) || area.includes(reportArea) || overlap.length >= 2 && overlap.length / Math.max(1, Math.min(areaTokens.length, 5)) >= 0.6);
        return Boolean(distanceMatch || areaMatch);
      });
    }

    function normalizeArea(value) { return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }

    function categorySlug(value) {
      const normalized = normalizeCategory(value);
      if (normalized.indexOf("pothole") >= 0 || normalized.indexOf("road damage") >= 0) return "pothole";
      if (normalized.indexOf("garbage") >= 0) return "garbage";
      if (normalized.indexOf("water") >= 0 || normalized.indexOf("drain") >= 0) return "drainage";
      if (normalized.indexOf("streetlight") >= 0 || normalized.indexOf("electricity") >= 0) return "streetlight";
      return "other";
    }

    async function refreshDuplicateCheck() {
      if (!lockedLocation) return;
      const merged = new Map();
      findNearbyComplaints().forEach(function (report) { merged.set(String(report.id), report); });
      try {
        const params = new URLSearchParams({ category: categorySlug(category.value), radius_m: "500" });
        if (lockedLocation.point) { params.set("latitude", lockedLocation.point.lat); params.set("longitude", lockedLocation.point.lng); }
        if (areaMetadata.spoken_area || lockedLocation.address) params.set("spoken_area", areaMetadata.spoken_area || lockedLocation.address);
        const response = await fetch(API_BASE_URL + "/api/reports/nearby?" + params.toString());
        if (response.ok) {
          const backendReports = await response.json();
          backendReports.forEach(function (item) {
            const slugToCategory = { pothole: "Pothole / Road damage", streetlight: "Streetlight", drainage: "Blocked drainage", garbage: "Garbage accumulation", water_leakage: "Water leakage" };
            merged.set(String(item.id), Object.assign({}, item, {
              serverBacked: true,
              category: slugToCategory[item.category] || item.category,
              location: { address: item.location_text, latitude: item.latitude, longitude: item.longitude, spoken_area: item.spoken_area }
            }));
          });
        }
      } catch (error) { /* Keep localStorage duplicate results when the backend is offline. */ }
      nearbyComplaints = Array.from(merged.values());
      showNearbyComplaints(nearbyComplaints);
      return nearbyComplaints;
    }

    function showNearbyComplaints(reports) {
      duplicateWarning.replaceChildren();
      if (!reports.length) {
        duplicateWarning.hidden = true;
        return;
      }
      const title = document.createElement("strong");
      const areaLabel = areaMetadata.spoken_area || (lockedLocation && lockedLocation.address) || "this area";
      title.textContent = reports.length + " existing reports already filed in " + areaLabel + " for " + (category.options[category.selectedIndex] && category.options[category.selectedIndex].text || "this category") + " — Upvote to boost priority or file as a new spot.";
      duplicateWarning.appendChild(title);
      reports.forEach(function (report) {
        const item = document.createElement("article");
        item.className = "nearby-match-card";
        const id = document.createElement("strong");
        id.textContent = "Report ID: " + (report.id || "Not recorded");
        const reportCategory = document.createElement("p");
        reportCategory.textContent = "Category: " + (report.category || report.issue_type || "Not recorded");
        const description = document.createElement("p");
        description.textContent = "Description: " + (report.description || "Not recorded");
        const statusText = document.createElement("p");
        statusText.textContent = "Current status: " + (report.status || "Not recorded");
        const supportRow = document.createElement("div");
        supportRow.className = "duplicate-support-row";
        const upvoteCount = document.createElement("span");
        const currentUpvotes = Math.max(0, Number(report.upvotes) || 0);
        upvoteCount.className = "duplicate-upvote-count";
        upvoteCount.textContent = "Community upvotes: " + currentUpvotes;
        const supportButton = document.createElement("button");
        supportButton.className = "button button-secondary duplicate-upvote-button";
        supportButton.type = "button";
        supportButton.textContent = "I Face This Too (+1 Upvote)";
        const supportMessage = document.createElement("p");
        supportMessage.className = "duplicate-support-message";
        supportMessage.setAttribute("role", "status");
        supportMessage.setAttribute("aria-live", "polite");
        const alreadyVoted = window.OoruVoiceReports
          && window.OoruVoiceReports.hasCurrentUserUpvoted(report);
        if (alreadyVoted) {
          supportButton.disabled = true;
          supportButton.textContent = "You already supported this report";
        }
        supportButton.addEventListener("click", function () {
          if (!window.OoruVoiceReports || typeof window.OoruVoiceReports.upvoteReport !== "function") return;
          supportButton.disabled = true;
          const result = window.OoruVoiceReports.upvoteReport(report.id);
          if (!result.ok) {
            supportButton.disabled = false;
            supportMessage.textContent = result.message || "Your support could not be saved.";
            return;
          }
          upvoteCount.textContent = "Community upvotes: " + result.upvotes;
          if (result.alreadyVoted) {
            supportButton.textContent = "You already supported this report";
            supportMessage.textContent = "You have already supported this existing report.";
            return;
          }
          supportButton.textContent = "Support added";
          supportMessage.textContent = "\u2713 Your support was added to this existing report";
        });
        supportRow.append(upvoteCount, supportButton);
        item.append(id, reportCategory, description, statusText, supportRow, supportMessage);
        duplicateWarning.appendChild(item);
      });
      duplicateWarning.hidden = false;
    }

    function offerVoiceDuplicate(onContinue) {
      const reports = lockedLocation ? (nearbyComplaints.length ? nearbyComplaints : findNearbyComplaints()) : [];
      if (!reports.length || !Recognition || duplicateVoiceOffered) { onContinue(); return; }
      duplicateVoiceOffered = true;
      const commuterCount = reports.reduce(function (total, report) { return total + 1 + Math.max(0, Number(report.upvotes) || 0); }, 0);
      const prompt = commuterCount + " commuters already reported this issue nearby. Say Upvote to boost priority, or New to file separately.";
      setSpeechStatus(prompt, "success");
      speak(prompt, function () {
        const choice = new Recognition(); choice.lang = language.code; choice.continuous = false; choice.interimResults = false;
        let choiceHandled = false;
        voiceConfirmStatus.hidden = false; voiceConfirmStatus.textContent = "Listening for 'Upvote' or 'New'…";
        choice.onresult = async function (event) {
          choiceHandled = true;
          const command = event.results[0][0].transcript.toLowerCase();
          if (/\bupvote\b/.test(command)) {
          const target = reports[0];
            let result = /^RPT-/i.test(String(target.id)) ? null : (window.OoruVoiceReports && window.OoruVoiceReports.upvoteReport(target.id));
            if (!result || !result.ok) {
              try {
                const response = await fetch(API_BASE_URL + "/api/reports/" + encodeURIComponent(target.id) + "/upvote", { method: "POST" });
                if (!response.ok) throw new Error("upvote unavailable");
                const data = await response.json(); target.upvotes = data.upvotes;
                result = { ok: true, upvotes: data.upvotes };
              } catch (error) { speak(result && result.message || "Could not add your support.", onContinue); return; }
            }
            if (window.OoruVoiceReports && typeof window.OoruVoiceReports.saveReport === "function") window.OoruVoiceReports.saveReport(target);
            speak("Thanks. Your upvote was added. This report now has " + result.upvotes + " commuter supports.", onContinue);
          } else if (/\bnew\b/.test(command)) speak("Okay. You can file this as a separate report.", onContinue);
          else { speak("I did not hear Upvote or New. Continuing with your report.", onContinue); }
        };
        choice.onerror = function () { voiceConfirmStatus.textContent = "Continuing with your report."; onContinue(); };
        choice.onend = function () { if (!choiceHandled && voiceConfirmStatus.textContent.indexOf("Listening") === 0) { voiceConfirmStatus.textContent = "No choice heard; continuing with your report."; onContinue(); } };
        try { choice.start(); } catch (error) { voiceConfirmStatus.textContent = "Continuing with your report."; onContinue(); }
      });
    }

    function confirmLocation(point, source) {
      const hasPoint = point && Number.isFinite(point.lat) && Number.isFinite(point.lng);
      if (source === "gps" || source === "manual") areaMetadata.location_source = source === "gps" ? "Device GPS" : "Manual Location";
      lockedLocation = {
        point: hasPoint ? { lat: point.lat, lng: point.lng } : null,
        address: areaMetadata.spoken_area || address.value.trim(),
        spoken_area: areaMetadata.spoken_area || null, ward_or_zone: areaMetadata.ward_or_zone || null,
        city: areaMetadata.city || null, location_source: areaMetadata.location_source || source,
        municipal_portal_name: areaMetadata.municipal_portal_name || null,
        municipal_portal_url: areaMetadata.municipal_portal_url || null
      };
      renderAreaLock();
      updateMapLock(true);
      locationActiveBadge.hidden = false;
      locationError.hidden = true;
      showLocationMessage(source === "gps"
        ? "Location active. Existing reports for this category were checked."
        : "Manual location confirmed. Existing reports for this category were checked.", "success");
      refreshDuplicateCheck();
      updatePrerequisites();
      updateSubmitVisibility();
      if (parsedVoiceResult) finishVoiceReview(parsedVoiceResult);
    }

    function updateMapLock(locked) {
      if (photoEvidencePanel) photoEvidencePanel.hidden = !locked;
      useLocationButton.disabled = locked || !category.value;
      lockButton.hidden = locked;
      unlockButton.hidden = !locked;
      if (map) {
        if (locked) {
          map.dragging.disable();
          map.scrollWheelZoom.disable();
          if (marker && marker.dragging) marker.dragging.disable();
        } else {
          map.dragging.enable();
          map.scrollWheelZoom.enable();
          if (marker && marker.dragging) marker.dragging.enable();
        }
      }
      updatePrerequisites();
      updateSubmitVisibility();
    }

    function readCompressedPhoto(file) {
      return new Promise(function (resolve, reject) {
        if (!file || file.size > 8 * 1024 * 1024) {
          resolve(null);
          return;
        }
        const reader = new FileReader();
        reader.onerror = function () { reject(new Error("The image could not be read.")); };
        reader.onload = function () {
          const image = new Image();
          image.onerror = function () { reject(new Error("The selected file is not a readable image.")); };
          image.onload = function () {
            const longestSide = Math.max(image.naturalWidth, image.naturalHeight);
            const scale = Math.min(1, 1200 / longestSide);
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
            const context = canvas.getContext("2d");
            if (!context) {
              reject(new Error("Image compression is not available in this browser."));
              return;
            }
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            try {
              resolve(canvas.toDataURL("image/jpeg", 0.72));
            } catch (error) {
              reject(error);
            }
          };
          image.src = String(reader.result || "");
        };
        reader.readAsDataURL(file);
      });
    }

    function releasePhotoPreview() {
      if (photoPreviewUrl && photoPreviewUrl.indexOf("blob:") === 0) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
      photoPreviewUrl = "";
    }

    async function preparePhotoEvidence(file, token) {
      isProcessingPhoto = true;
      photoStatus.textContent = "Preparing a smaller photo for this browser...";
      updateSubmitVisibility();
      releasePhotoPreview();
      try {
        const compressedDataUrl = await readCompressedPhoto(file);
        if (token !== photoReadToken) return;
        const canStoreImage = Boolean(compressedDataUrl && compressedDataUrl.length <= 320000);
        photoEvidence = {
          filename: file.name || "photo-evidence.jpg",
          dataUrl: canStoreImage ? compressedDataUrl : ""
        };
        if (canStoreImage) {
          photoPreviewUrl = compressedDataUrl;
          photoStatus.textContent = "Compressed photo ready. It will stay in this browser with the report.";
        } else {
          photoPreviewUrl = URL.createObjectURL(file);
          photoStatus.textContent = "This photo is large, so only its filename will be saved with the report.";
        }
        photoThumbnail.src = photoPreviewUrl;
        photoThumbnail.alt = "Preview of attached evidence: " + photoEvidence.filename;
        photoPreview.hidden = false;
      } catch (error) {
        photoEvidence = null;
        photoPreview.hidden = true;
        photoStatus.textContent = "The photo could not be prepared. You can try another image or continue without one.";
      } finally {
        if (token === photoReadToken) {
          isProcessingPhoto = false;
          updateSubmitVisibility();
        }
      }
    }

    function removePhotoEvidence() {
      photoReadToken += 1;
      isProcessingPhoto = false;
      photoEvidence = null;
      photoInput.value = "";
      photoPreview.hidden = true;
      photoThumbnail.removeAttribute("src");
      photoStatus.textContent = "";
      releasePhotoPreview();
      updateSubmitVisibility();
    }

    function getCurrentUserForSubmission() {
      try {
        const savedUser = JSON.parse(localStorage.getItem("ooruvoice_current_user") || "null");
        return savedUser && typeof savedUser === "object" ? savedUser : {};
      } catch (error) {
        return {};
      }
    }

    function saveComplaint() {
      const reports = window.OoruVoiceReports ? window.OoruVoiceReports.getAllReports() : [];
      const currentYear = new Date().getFullYear();
      const prefix = "OV-" + currentYear + "-";
      const maxSequence = reports.reduce(function (max, report) {
        if (!report || typeof report.id !== "string" || !report.id.startsWith(prefix)) return max;
        const seq = Number(report.id.slice(prefix.length));
        return Number.isInteger(seq) ? Math.max(max, seq) : max;
      }, 0);
      const id = prefix + String(maxSequence + 1).padStart(3, "0");
      const user = getCurrentUserForSubmission();
      const userContact = String(user.contact || "");
      const createdAt = new Date().toISOString();
      const severityReport = { category: category.value, upvotes: 0 };
      const severity = window.OoruVoiceReports
        ? window.OoruVoiceReports.getReportSeverity(severityReport)
        : "Low";
      const slaHours = window.OoruVoiceReports
        ? window.OoruVoiceReports.getReportSlaHours(severityReport)
        : 72;
      const complaint = {
        id: id,
        timestamp: createdAt,
        description: reportText.value.trim(),
        category: category.value,
        spoken_area: lockedLocation.spoken_area || null,
        ward_or_zone: lockedLocation.ward_or_zone || null,
        city: lockedLocation.city || null,
        location_source: lockedLocation.location_source || null,
        municipal_portal_name: lockedLocation.municipal_portal_name || null,
        municipal_portal_url: lockedLocation.municipal_portal_url || null,
        language: language.label,
        languageCode: language.code,
        location: {
          address: lockedLocation.address,
          latitude: lockedLocation.point ? lockedLocation.point.lat : null,
          longitude: lockedLocation.point ? lockedLocation.point.lng : null,
          spoken_area: lockedLocation.spoken_area || null,
          ward_or_zone: lockedLocation.ward_or_zone || null,
          city: lockedLocation.city || null,
          location_source: lockedLocation.location_source || null,
          municipal_portal_name: lockedLocation.municipal_portal_name || null,
          municipal_portal_url: lockedLocation.municipal_portal_url || null
        },
        photoEvidence: photoEvidence ? {
          filename: photoEvidence.filename,
          dataUrl: photoEvidence.dataUrl || ""
        } : null,
        upvotes: 0,
        upvotedBy: [],
        severity: severity,
        slaHours: slaHours,
        slaDueAt: new Date(new Date(createdAt).getTime() + slaHours * 60 * 60 * 1000).toISOString(),
        reporter: {
          id: user.accountId || "",
          name: user.name || "",
          mobile: user.mobile || (userContact.indexOf("@") === -1 ? userContact : ""),
          email: user.email || (userContact.indexOf("@") !== -1 ? userContact : ""),
          area: user.area || ""
        },
        status: "Portal filing in progress",
        officialPortalStatus: "PENDING",
        statusHistory: [{ timestamp: createdAt, status: "Saved locally in OoruVoice" }],
        sampleData: false
      };

      try {
        const savedReports = window.OoruVoiceReports ? window.OoruVoiceReports.getStoredReports() : [];
        localStorage.setItem(REPORTS_KEY, JSON.stringify([complaint, ...savedReports]));
        return complaint;
      } catch (error) { return null; }
    }

    function saveReportUpdate(report, status, message) {
      const updatedAt = new Date().toISOString();
      report.officialPortalStatus = status;
      report.officialPortalMessage = message || "";
      report.statusHistory = Array.isArray(report.statusHistory) ? report.statusHistory : [];
      report.statusHistory.push({ timestamp: updatedAt, status: message || status });

      try {
        const savedReports = window.OoruVoiceReports ? window.OoruVoiceReports.getStoredReports() : [];
        const existingIndex = savedReports.findIndex(function (item) { return item && item.id === report.id; });
        if (existingIndex >= 0) savedReports[existingIndex] = report;
        else savedReports.unshift(report);
        localStorage.setItem(REPORTS_KEY, JSON.stringify(savedReports));
        return true;
      } catch (error) {
        return false;
      }
    }

    async function submitToGovernmentPortal(report) {
      const reporter = report.reporter || {};
      const location = report.location || {};
      const payload = {
        user_name: reporter.name || "",
        mobile_number: reporter.mobile || "",
        email: reporter.email || "",
        category: report.category,
        description: report.description,
        language: report.languageCode,
        address_text: location.address || "",
        latitude: location.latitude,
        longitude: location.longitude,
        spoken_area: report.spoken_area || location.spoken_area || "",
        ward_or_zone: report.ward_or_zone || location.ward_or_zone || "",
        city: report.city || location.city || "",
        location_source: report.location_source || location.location_source || "",
        municipal_portal_name: report.municipal_portal_name || location.municipal_portal_name || "",
        municipal_portal_url: report.municipal_portal_url || location.municipal_portal_url || "",
        ooruvoice_id: report.id
      };
      return postToGovernmentBackend("/api/reports/gov-autofill", payload);
    }

    async function syncReportToBackend(report) {
      const categorySlugs = { "Pothole / Road damage": "pothole", "Garbage accumulation": "garbage", "Water leakage": "water_leakage", "Streetlight": "streetlight", "Blocked drainage": "drainage", "Other": "other" };
      const location = report.location || {};
      try {
        const saved = await postToGovernmentBackend("/api/reports", {
          language: report.languageCode || "en-IN", description: report.description, category: categorySlugs[report.category] || "other",
          location_text: location.address || "Spoken area", spoken_area: report.spoken_area || location.spoken_area || null,
          ward_or_zone: report.ward_or_zone || location.ward_or_zone || null, city: report.city || location.city || null,
          location_source: report.location_source || location.location_source || null,
          municipal_portal_name: report.municipal_portal_name || location.municipal_portal_name || null,
          municipal_portal_url: report.municipal_portal_url || location.municipal_portal_url || null,
          latitude: location.latitude, longitude: location.longitude, location_confirmed: true
        }, 8000);
        report.backend_report_id = saved.id;
        saveReportUpdate(report, "SYNCED", "Saved to OoruVoice backend with area metadata");
      } catch (error) {
        // localStorage remains the durable offline copy if the API is unreachable.
      }
    }

    async function postToGovernmentBackend(path, payload, timeoutMs) {
      const endpoint = (typeof API_BASE_URL === "string" ? API_BASE_URL : "http://127.0.0.1:8000") + path;
      const controller = typeof AbortController === "function" ? new AbortController() : null;
      const timeoutId = controller ? window.setTimeout(function () { controller.abort(); }, timeoutMs || 90000) : null;

      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify(payload || {}),
          signal: controller ? controller.signal : undefined
        });
        let result = {};
        try { result = await response.json(); } catch (error) { result = {}; }
        if (!response.ok) throw new Error(result.message || "The filing service returned an error.");
        return result;
      } finally {
        if (timeoutId !== null) window.clearTimeout(timeoutId);
      }
    }

    function buildOfficialGrievanceSummary(report) {
      const reporter = report.reporter || {};
      const location = report.location || {};
      const latitude = Number(location.latitude);
      const longitude = Number(location.longitude);
      const coordinateText = Number.isFinite(latitude) && Number.isFinite(longitude)
        ? latitude.toFixed(5) + ", " + longitude.toFixed(5)
        : "Not recorded";
      const cleanedDescription = String(report.description || "").replace(/\s+/g, " ").trim();
      return [
        "OoruVoice Report ID: " + report.id,
        "Official Government Reference ID: " + (report.gov_reference_id || "Not received yet"),
        "Name: " + (reporter.name || "Not provided"),
        "Contact Number: " + (reporter.mobile || "Not provided"),
        "Email: " + (reporter.email || "Not provided"),
        "Issue Category: " + (report.category || "Not provided"),
        "Locked GPS Coordinates: " + coordinateText,
        "Area / Neighborhood: " + (report.spoken_area || location.spoken_area || location.address || "Not provided"),
        "Ward / Zone: " + (report.ward_or_zone || location.ward_or_zone || "Not provided"),
        "Municipal Portal: " + (report.municipal_portal_name || location.municipal_portal_name || "City portal lookup pending"),
        "Landmark: " + (location.address || "Not provided"),
        "Language: " + (report.language || "Not provided"),
        "Description: " + (cleanedDescription || "Not provided")
      ].join("\n");
    }

    function renderPortalRelayProgress(report, state, message) {
      const summary = document.getElementById("official-grievance-summary");
      const portalLink = document.getElementById("open-official-civic-portal");
      const liveStatus = document.getElementById("relay-live-status");
      const intro = document.getElementById("confirmation-intro");
      const title = document.getElementById("confirmation-title");
      const confirmationStatus = document.getElementById("confirmation-status");
      const filingLabel = document.getElementById("portal-filing-label");
      const steps = Array.from(document.querySelectorAll("[data-relay-step]"));
      const approvalStates = ["permission", "confirming", "verification", "manual"];
      const reportLocation = report.location || {};

      summary.value = buildOfficialGrievanceSummary(report);
      portalLink.href = report.municipal_portal_url || reportLocation.municipal_portal_url
        || (window.OoruVoice && window.OoruVoice.officialPortalUrl)
        || "https://erp.chennaicorporation.gov.in/pgr/";
      filingLabel.textContent = state === "matched" ? "Matched official municipal portal" : "Official portal filing status";
      permissionCard.hidden = state === "matched" || !approvalStates.includes(state);
      offlineActions.hidden = !["failed", "cancelled", "submitted", "manual", "matched"].includes(state);
      approvePortalButton.hidden = !approvalStates.includes(state);
      cancelPortalButton.hidden = state !== "permission";
      approvePortalButton.disabled = state === "confirming";
      cancelPortalButton.disabled = state === "confirming";
      approvePortalButton.textContent = state === "verification"
        ? "I Completed Verification - Check Status"
        : (state === "manual" ? "Check Portal After Review" : "Yes, Approve & Submit Report");

      const fillComplete = state !== "preparing" && state !== "failed";
      const resultActive = !["submitted"].includes(state);
      steps.forEach(function (step) {
        const key = step.dataset.relayStep;
        let stepClass = "is-pending";
        let stepState = "Waiting";
        let stepText = "Waiting for the previous step";
        if (key === "saved") {
          stepClass = "is-complete";
          stepState = "Saved";
          stepText = "Saved in OoruVoice (ID: " + report.id + ")";
        } else if (key === "filling") {
          stepClass = state === "preparing" ? "is-current" : (fillComplete ? "is-complete" : "is-pending");
          stepState = state === "preparing" ? "In progress" : (fillComplete ? "Complete" : "Not started");
          stepText = state === "preparing"
            ? "Opening official government portal and auto-filling your details..."
            : "Portal details are ready for your review";
        } else if (key === "result") {
          stepClass = state === "submitted" ? "is-complete" : (resultActive ? "is-current" : "is-pending");
          stepState = state === "submitted" ? "Submitted" : (state === "matched" ? "Portal matched" : (state === "cancelled" ? "Cancelled" : "Your choice"));
          if (state === "submitted") {
            stepText = "Submitted to Official Government Portal (Reference: " + (report.gov_reference_id || "not returned") + ")";
          } else if (state === "matched") {
            stepText = "Matched to " + (report.municipal_portal_name || "the city portal") + "; review and continue there";
          } else if (state === "permission") {
            stepText = "Waiting for your explicit permission to submit";
          } else if (state === "confirming") {
            stepText = "Submitting after your approval...";
          } else if (state === "verification") {
            stepText = "Complete the portal CAPTCHA/OTP in its open browser window";
          } else if (state === "manual") {
            stepText = "Review the open portal and check its status again";
          } else if (state === "cancelled") {
            stepText = "Cancelled by the user; report remains saved locally";
          } else if (state === "failed") {
            stepText = "Portal could not be reached; report remains saved locally";
          } else {
            stepText = "Waiting for the portal response";
          }
        }
        step.className = stepClass;
        step.querySelector(".relay-step-state").textContent = stepState;
        step.querySelector(".relay-step-text").textContent = stepText;
        step.removeAttribute("aria-current");
        if (stepClass === "is-current") step.setAttribute("aria-current", "step");
      });

      if (state === "preparing") {
        title.textContent = "Report saved";
        intro.textContent = "Your report is saved locally. The backend is opening the official portal and preparing the details.";
        confirmationStatus.textContent = "Opening official portal";
        liveStatus.textContent = "Opening official government portal and auto-filling your details...";
        permissionStatus.textContent = "";
      } else if (state === "matched") {
        title.textContent = "Official portal matched";
        intro.textContent = "Your report is saved in OoruVoice and matched to the correct city portal. Review the area details before continuing.";
        confirmationStatus.textContent = "Matched: " + (report.municipal_portal_name || "municipal portal");
        liveStatus.textContent = message || "Open the official portal to continue. OoruVoice has not submitted this complaint.";
        permissionStatus.textContent = "Your report remains saved here. The linked government portal is ready for you to review.";
      } else if (state === "permission") {
        title.textContent = "Report saved - permission needed";
        intro.textContent = "Review the auto-filled information below. The portal will receive the complaint only after you approve.";
        confirmationStatus.textContent = "Awaiting your permission to submit";
        liveStatus.textContent = "The portal is ready. Review the details and choose whether to submit.";
        permissionStatus.textContent = message || "Choose Yes to submit this report, or Cancel to keep it only in OoruVoice.";
      } else if (state === "confirming") {
        title.textContent = "Checking portal submission";
        intro.textContent = "Your approval was received. Waiting for the portal to confirm the result.";
        confirmationStatus.textContent = "Submission in progress";
        liveStatus.textContent = "Submitting your approved report to the official portal...";
        permissionStatus.textContent = "Please keep the portal browser window open.";
      } else if (state === "verification") {
        title.textContent = "Manual portal verification needed";
        intro.textContent = "The report remains saved locally while the portal asks for a citizen verification step.";
        confirmationStatus.textContent = "Awaiting CAPTCHA/OTP completion";
        liveStatus.textContent = message || "Complete the CAPTCHA/OTP yourself in the opened portal browser window.";
        permissionStatus.textContent = "After completing verification in the portal window, return here and check the status.";
      } else if (state === "manual") {
        title.textContent = "Portal status needs review";
        intro.textContent = "The report remains saved locally. Check the open portal window before continuing.";
        confirmationStatus.textContent = "Portal result not confirmed yet";
        liveStatus.textContent = message || "Review the open portal window and complete any requested fields yourself.";
        permissionStatus.textContent = "If the portal details need edits, review them there before checking the status again.";
      } else if (state === "submitted") {
        title.textContent = "Submitted to Official Government Portal";
        intro.textContent = "The backend reports that the portal accepted the complaint. Keep its reference ID for follow-up.";
        confirmationStatus.textContent = "Submitted to Official Government Portal. Reference ID: " + (report.gov_reference_id || "not returned");
        liveStatus.textContent = "\u2713 Officially submitted to the government portal";
        permissionStatus.textContent = "";
      } else if (state === "cancelled") {
        title.textContent = "Report saved locally";
        intro.textContent = "You cancelled portal submission. Your report remains saved in OoruVoice and was not submitted by this action.";
        confirmationStatus.textContent = "Saved locally - not submitted";
        liveStatus.textContent = "Portal submission cancelled. Your report is still available on the dashboard.";
        permissionStatus.textContent = "";
      } else {
        title.textContent = "Report saved locally";
        intro.textContent = "The backend could not complete the portal handoff. Your report is saved locally; you can copy the details or open the portal yourself.";
        confirmationStatus.textContent = "Portal filing not confirmed";
        liveStatus.textContent = message || "Backend unavailable. Your report remains saved locally.";
        permissionStatus.textContent = "";
      }
    }

    function renderOptions(query) {
      const normalizedQuery = String(query || "").trim().toLocaleLowerCase();
      options.replaceChildren();
      const matches = LANGUAGES.filter(function (item) {
        return !normalizedQuery
          || item.label.toLocaleLowerCase().includes(normalizedQuery)
          || item.code.toLocaleLowerCase().includes(normalizedQuery);
      });
      matches.forEach(function (item, index) {
        const option = document.createElement("button");
        option.type = "button";
        option.className = "language-option";
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", "false");
        option.dataset.languageCode = item.code;
        option.innerHTML = "<span lang=\"" + item.code.slice(0, 2) + "\">" + item.label + "</span><span class=\"language-code\">" + item.code + "</span>";
        option.addEventListener("click", function () { selectLanguage(item); });
        option.addEventListener("keydown", function (event) {
          const allOptions = Array.from(options.querySelectorAll(".language-option"));
          const currentIndex = allOptions.indexOf(option);
          if (event.key === "ArrowDown") {
            event.preventDefault();
            (allOptions[currentIndex + 1] || allOptions[0]).focus();
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            if (currentIndex <= 0) search.focus();
            else allOptions[currentIndex - 1].focus();
          } else if (event.key === "Escape") {
            options.hidden = true;
            search.setAttribute("aria-expanded", "false");
            search.focus();
          }
        });
        options.appendChild(option);
      });
      options.hidden = matches.length === 0;
      search.setAttribute("aria-expanded", String(matches.length > 0));
      selectionHint.textContent = matches.length ? "Type to filter the list, then choose a language." : "No matching language. Try a language name or code.";
    }

    function selectLanguage(item) {
      language = item;
      search.value = item.label + " (" + item.code + ")";
      options.hidden = true;
      search.setAttribute("aria-expanded", "false");
      selectionHint.hidden = true;
      selectedMessage.textContent = "Language set to " + item.label + " (" + item.code + ").";
      selectedMessage.hidden = false;
      workspaceLanguage.textContent = item.label + " · " + item.code;
      workspace.hidden = false;
      updatePrerequisites();
      if (!window.OoruVoice || !window.OoruVoice.saveSelectedLanguage(item.code, item.label)) {
        selectedMessage.textContent += " Your choice could not be saved for this browser session.";
      }
      initMap();
      if (map) window.setTimeout(function () { map.invalidateSize(); }, 100);
      updatePrerequisites();
      if (!Recognition) setSpeechStatus("Voice is not available in this browser. Type your report in the box below.", "error");
    }

    search.addEventListener("focus", function () { renderOptions(search.value); });
    search.addEventListener("input", function () {
      language = null;
      workspace.hidden = true;
      selectedMessage.hidden = true;
      selectionHint.hidden = false;
      renderOptions(search.value);
    });
    search.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown" && !options.hidden) {
        event.preventDefault();
        const first = options.querySelector(".language-option");
        if (first) first.focus();
      } else if (event.key === "Escape") {
        options.hidden = true;
        search.setAttribute("aria-expanded", "false");
      } else if (event.key === "Enter" && !options.hidden) {
        event.preventDefault();
        const first = options.querySelector(".language-option");
        if (first) first.click();
      }
    });

    document.getElementById("change-language-button").addEventListener("click", function () {
      workspace.hidden = true;
      language = null;
      search.focus();
      renderOptions(search.value);
    });

    updatePrerequisites();
    const savedLanguage = window.OoruVoice && window.OoruVoice.getSelectedLanguage ? window.OoruVoice.getSelectedLanguage() : null;
    selectLanguage(LANGUAGES.find(function (item) { return savedLanguage && item.code === savedLanguage.code; }) || LANGUAGES[0]);
    startButton.addEventListener("click", function () { startListening(false); });
    stopButton.addEventListener("click", function () {
      if (!recognition || !isListening) return;
      setListening(false);
      setSpeechStatus("Stopped. Review or edit your report below.", "stopped");
      recognition.stop();
    });
    retryButton.addEventListener("click", function () {
      if (recognition && isListening) recognition.stop();
      startListening(true);
    });
    reportText.addEventListener("input", function () {
      manuallyEdited = true;
      updateSubmitVisibility();
    });
    category.addEventListener("change", function () {
      duplicateVoiceOffered = false;
      duplicateWarning.hidden = true;
      updatePrerequisites();
      updateSubmitVisibility();
      if (lockedLocation) refreshDuplicateCheck();
    });
    address.addEventListener("input", function () {
      locationError.hidden = true;
      if (lockedLocation) {
        lockedLocation.address = address.value.trim();
        if (areaMetadata.location_source === "Spoken Area Lock") {
          areaMetadata.spoken_area = address.value.trim() || null;
          lockedLocation.spoken_area = areaMetadata.spoken_area;
          lockedLocation.location_source = "Manual Location";
          areaMetadata.location_source = "Manual Location";
          renderAreaLock(); refreshDuplicateCheck();
        }
      }
      updateSubmitVisibility();
    });

    if (editAreaButton) editAreaButton.addEventListener("click", function () {
      if (lockedLocation) {
        lockedLocation = null;
        selectedPoint = null;
        if (marker && map) { map.removeLayer(marker); marker = null; }
        areaMetadata = { spoken_area: null, ward_or_zone: null, city: null, location_source: "Manual Location", municipal_portal_name: null, municipal_portal_url: null };
        areaMetadata.location_source = "Manual Location";
        renderAreaLock();
        updateMapLock(false);
        locationActiveBadge.hidden = true;
      }
      address.focus();
      address.select();
      showLocationMessage("Edit the area, then confirm it on the map or use GPS.", "info");
    });

    useLocationButton.addEventListener("click", function () {
      if (!navigator.geolocation) {
        showLocationMessage("Location access is unavailable. Enter a street or landmark, then tap the map to place a pin manually.", "error");
        return;
      }
      useLocationButton.disabled = true;
      showLocationMessage("Requesting your location. Your browser may ask you to allow access.", "info");
      navigator.geolocation.getCurrentPosition(function (position) {
        const point = { lat: position.coords.latitude, lng: position.coords.longitude };
        deviceGPSPoint = point;
        areaMetadata = { spoken_area: null, ward_or_zone: null, city: null, location_source: "Device GPS", municipal_portal_name: null, municipal_portal_url: null };
        renderAreaLock();
        if (map) map.setView(point, 17);
        placePin(point);
        confirmLocation(point, "gps");
      }, function (error) {
        const messages = {
          1: "Location permission was denied. Enter a street or landmark, tap the map to place a pin, then confirm manually.",
          2: "Your location could not be found. Enter a street or landmark, tap the map to place a pin, then confirm manually.",
          3: "Finding your location took too long. Enter a street or landmark, tap the map to place a pin, then confirm manually."
        };
        showLocationMessage(messages[error.code] || "Location could not be read. Enter a street or landmark and place the map pin manually.", "error");
        useLocationButton.disabled = !category.value;
      }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
    });

    lockButton.addEventListener("click", function () {
      if (!category.value) {
        document.getElementById("report-category").focus();
        return;
      }
      if (!selectedPoint || !address.value.trim()) {
        locationError.hidden = false;
        if (!selectedPoint) document.getElementById("report-map").scrollIntoView({ behavior: "smooth", block: "center" });
        else address.focus();
        return;
      }
      confirmLocation(selectedPoint, "manual");
    });

    unlockButton.addEventListener("click", function () {
      lockedLocation = null;
      duplicateWarning.hidden = true;
      locationActiveBadge.hidden = true;
      updateMapLock(false);
      showLocationMessage("Location unlocked. Adjust the pin or address, then lock it again.", "info");
    });

    photoInput.addEventListener("change", function () {
      const file = photoInput.files && photoInput.files[0];
      if (!file) return;
      if (!file.type || !file.type.startsWith("image/")) {
        photoStatus.textContent = "Choose an image file, or continue without photo evidence.";
        photoInput.value = "";
        return;
      }
      preparePhotoEvidence(file, ++photoReadToken);
    });

    removePhotoButton.addEventListener("click", removePhotoEvidence);
    window.addEventListener("beforeunload", releasePhotoPreview);

    const copyOfficialReportButton = document.getElementById("copy-official-report-details");
    copyOfficialReportButton.addEventListener("click", async function () {
      const copyStatus = document.getElementById("copy-official-report-status");
      const summaryText = document.getElementById("official-grievance-summary").value;
      copyStatus.textContent = "";
      try {
        if (!navigator.clipboard || !navigator.clipboard.writeText) {
          throw new Error("Clipboard access is unavailable in this browser context.");
        }
        await navigator.clipboard.writeText(summaryText);
        copyStatus.textContent = "\u2713 Copied!";
      } catch (error) {
        copyStatus.textContent = "Could not copy automatically. Select the summary text and copy it manually.";
      }
    });

    submitButton.addEventListener("click", async function () {
      submitError.hidden = true;
      if (!reportText.value.trim() || !category.value || !lockedLocation) {
        updateSubmitVisibility();
        return;
      }
      submitButton.disabled = true;
      const report = saveComplaint();
      if (!report) {
        submitError.textContent = "This browser could not save the report. Please try again.";
        submitError.hidden = false;
        submitButton.disabled = false;
        return;
      }

      speak("Your OoruVoice report ID is " + report.id + ". Your report has been saved.");

      activePortalReport = report;
      portalPermissionState = "preparing";
      document.getElementById("new-report-id").textContent = report.id;
      document.getElementById("confirmation-category").textContent = report.category;
      document.getElementById("confirmation-location").textContent = report.location.address || "GPS coordinates confirmed";
      reportCard.hidden = true;
      confirmation.hidden = false;
      renderPortalRelayProgress(report, "preparing");
      confirmation.scrollIntoView({ behavior: "smooth", block: "start" });

      await syncReportToBackend(report);

      let result;
      try {
        result = await submitToGovernmentPortal(report);
      } catch (error) {
        const offlineMessage = error.name === "AbortError"
          ? "The backend took too long to respond. Your report is saved locally."
          : "The backend is unavailable. Your report is saved locally.";
        report.status = "Saved locally - portal was not prepared";
        report.officialPortalMessage = offlineMessage;
        saveReportUpdate(report, "FAILED", report.status);
        portalPermissionState = "failed";
        renderPortalRelayProgress(report, "failed", offlineMessage);
        return;
      }

      const resultStatus = String(result && result.status || "").toUpperCase();
      if (resultStatus === "PORTAL_MATCHED") {
        report.municipal_portal_name = result.municipal_portal_name || report.municipal_portal_name;
        report.municipal_portal_url = result.municipal_portal_url || report.municipal_portal_url;
        report.status = "Matched to official municipal portal";
        report.officialPortalMessage = result.message || "Review and continue on the official city portal.";
        saveReportUpdate(report, "PORTAL_MATCHED", report.status);
        portalPermissionState = "matched";
        renderPortalRelayProgress(report, "matched", report.officialPortalMessage);
        return;
      }
      if (resultStatus === "AWAITING_USER_PERMISSION") {
        report.gov_portal_session_id = result.session_id || "";
        report.gov_portal_prepared_at = result.prepared_at || new Date().toISOString();
        report.gov_portal_unmatched_fields = Array.isArray(result.unmatched_fields) ? result.unmatched_fields : [];
        report.status = "Awaiting your permission to submit";
        saveReportUpdate(report, "AWAITING_USER_PERMISSION", report.status);
        portalPermissionState = "permission";
        const unmatchedNote = report.gov_portal_unmatched_fields.length
          ? " Could not auto-fill: " + report.gov_portal_unmatched_fields.join(", ") + ". Check those fields in the open portal window."
          : "";
        renderPortalRelayProgress(report, "permission", (result.message || "") + unmatchedNote);
        return;
      }

      report.status = "Portal preparation not confirmed";
      report.officialPortalMessage = result && result.message || "The backend did not prepare a portal session.";
      saveReportUpdate(report, "FAILED", report.status);
      portalPermissionState = "failed";
      renderPortalRelayProgress(report, "failed", report.officialPortalMessage);
    });

    approvePortalButton.addEventListener("click", async function () {
      const report = activePortalReport;
      if (!report || !report.id || !["permission", "verification", "manual"].includes(portalPermissionState)) return;

      approvePortalButton.disabled = true;
      portalPermissionState = "confirming";
      renderPortalRelayProgress(report, "confirming");

      let result;
      try {
        result = await postToGovernmentBackend(
          "/api/reports/" + encodeURIComponent(report.id) + "/gov-confirm-submit",
          {}
        );
      } catch (error) {
        report.status = "Portal result needs checking";
        report.officialPortalMessage = "The backend could not be reached after approval. Check the open portal window before trying again.";
        saveReportUpdate(report, "AWAITING_PORTAL_CONFIRMATION", report.status);
        portalPermissionState = "manual";
        renderPortalRelayProgress(report, "manual", report.officialPortalMessage);
        return;
      }

      const resultStatus = String(result && result.status || "").toUpperCase();
      if (resultStatus === "SUBMITTED_TO_GOV_PORTAL") {
        report.gov_reference_id = result.gov_reference_id || "";
        report.officialPortalSubmittedAt = result.confirmation_timestamp || new Date().toISOString();
        report.status = "Submitted to Official Government Portal";
        report.gov_portal_session_id = "";
        saveReportUpdate(report, "SUBMITTED_TO_GOV_PORTAL", report.status);
        portalPermissionState = "submitted";
        renderPortalRelayProgress(report, "submitted");
      } else if (resultStatus === "AWAITING_MANUAL_VERIFICATION") {
        report.status = "Awaiting manual portal verification";
        report.officialPortalMessage = result.message || "Complete the requested verification in the portal window.";
        saveReportUpdate(report, "AWAITING_MANUAL_VERIFICATION", report.status);
        portalPermissionState = "verification";
        renderPortalRelayProgress(report, "verification", report.officialPortalMessage);
      } else if (resultStatus === "NEEDS_USER_INPUT" || resultStatus === "AWAITING_PORTAL_CONFIRMATION") {
        report.status = "Portal status needs review";
        report.officialPortalMessage = result.message || "Review the open portal window before checking again.";
        saveReportUpdate(report, resultStatus, report.status);
        portalPermissionState = "manual";
        renderPortalRelayProgress(report, "manual", report.officialPortalMessage);
      } else {
        report.status = "Portal submission not confirmed";
        report.officialPortalMessage = result && result.message || "The portal did not confirm submission.";
        saveReportUpdate(report, "FAILED", report.status);
        portalPermissionState = "failed";
        renderPortalRelayProgress(report, "failed", report.officialPortalMessage);
      }
    });

    cancelPortalButton.addEventListener("click", async function () {
      const report = activePortalReport;
      if (!report || !report.id || portalPermissionState !== "permission") return;

      cancelPortalButton.disabled = true;
      approvePortalButton.disabled = true;
      permissionStatus.textContent = "Closing the prepared portal window...";
      try {
        const result = await postToGovernmentBackend(
          "/api/reports/" + encodeURIComponent(report.id) + "/gov-cancel",
          {}
        );
        const resultStatus = String(result && result.status || "").toUpperCase();
        if (resultStatus !== "CANCELLED" && resultStatus !== "NO_ACTIVE_SESSION") {
          throw new Error(result.message || "The portal session could not be closed.");
        }
        report.status = "Saved locally - not submitted";
        report.gov_portal_session_id = "";
        saveReportUpdate(report, "CANCELLED", report.status);
        portalPermissionState = "cancelled";
        renderPortalRelayProgress(report, "cancelled");
      } catch (error) {
        report.status = "Portal close not confirmed";
        report.officialPortalMessage = "The backend could not close the portal session. Your report stays local; close the separate portal window yourself if it is open.";
        saveReportUpdate(report, "FAILED", report.status);
        portalPermissionState = "failed";
        renderPortalRelayProgress(report, "failed", report.officialPortalMessage);
      }
    });

    document.addEventListener("click", function (event) {
      if (!event.target.closest(".language-picker-card")) {
        options.hidden = true;
        search.setAttribute("aria-expanded", "false");
      }
    });
  });
})();
