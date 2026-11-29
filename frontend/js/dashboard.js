/* Community dashboard built from clearly labeled sample reports and browser drafts. */
(function () {
  "use strict";

  const CHENNAI_START = [13.0827, 80.2707];
  const CATEGORIES = [
    "Pothole / Road damage",
    "Garbage accumulation",
    "Water leakage",
    "Streetlight",
    "Electricity / Streetlight",
    "Blocked drainage",
    "Other"
  ];

  document.addEventListener("DOMContentLoaded", function () {
    const categoryFilter = document.getElementById("category-filter");
    const statusFilter = document.getElementById("status-filter");
    if (!categoryFilter || !statusFilter || !window.OoruVoiceReports) return;

    const reportList = document.getElementById("report-list");
    const emptyMessage = document.getElementById("empty-reports");
    const mapMessage = document.getElementById("dashboard-map-message");
    const relatedList = document.getElementById("related-groups");
    let allReports = window.OoruVoiceReports.getAllReports();
    let groups = [];
    const currentUser = window.OoruVoice && window.OoruVoice.getUser ? window.OoruVoice.getUser() : null;
    const userName = document.getElementById("dashboard-user-name");
    const logoutButton = document.getElementById("dashboard-logout");
    if (userName && currentUser) userName.textContent = currentUser.name;
    if (logoutButton) {
      logoutButton.addEventListener("click", function () {
        if (window.OoruVoice) window.OoruVoice.clearUser();
        window.location.href = "../index.html";
      });
    }

    CATEGORIES.forEach(function (category) {
      const option = document.createElement("option");
      option.value = category;
      option.textContent = category;
      categoryFilter.appendChild(option);
    });

    function refreshStatusOptions() {
      const selected = statusFilter.value;
      statusFilter.replaceChildren();
      const allOption = document.createElement("option");
      allOption.value = "";
      allOption.textContent = "All statuses";
      statusFilter.appendChild(allOption);
      Array.from(new Set(allReports.map(function (report) { return report.status || "Status not recorded"; })))
        .sort()
        .forEach(function (reportStatus) {
          const option = document.createElement("option");
          option.value = reportStatus;
          option.textContent = reportStatus;
          statusFilter.appendChild(option);
        });
      statusFilter.value = Array.from(statusFilter.options).some(function (option) { return option.value === selected; })
        ? selected
        : "";
    }

    function updateSummaryCounts() {
      document.getElementById("total-count").textContent = String(allReports.length);
      document.getElementById("open-count").textContent = String(allReports.filter(isOpen).length);
      groups = findRelatedGroups(allReports);
      document.getElementById("related-count").textContent = String(groups.length);
    }

    let map = null;
    let markerLayer = null;
    if (window.L) {
      map = window.L.map("dashboard-map", { scrollWheelZoom: false }).setView(CHENNAI_START, 16);
      if (window.OoruVoiceMaps) window.OoruVoiceMaps.addBaseLayers(map);
      markerLayer = window.L.layerGroup().addTo(map);
    } else {
      mapMessage.hidden = false;
    }

    function refreshDashboardData() {
      allReports = window.OoruVoiceReports.getAllReports();
      refreshStatusOptions();
      updateSummaryCounts();
      renderReports();
      renderRelatedGroups();
    }

    function renderReports() {
      const selectedCategory = categoryFilter.value;
      const selectedStatus = statusFilter.value;
      const reports = allReports.filter(function (report) {
        return (!selectedCategory || report.category === selectedCategory)
          && (!selectedStatus || report.status === selectedStatus);
      }).sort(function (first, second) {
        return new Date(second.timestamp).getTime() - new Date(first.timestamp).getTime();
      });

      reportList.replaceChildren();
      reports.forEach(function (report) { reportList.appendChild(createReportCard(report)); });
      emptyMessage.hidden = reports.length > 0;

      if (markerLayer) {
        markerLayer.clearLayers();
        allReports.forEach(addMapPin);
      }
    }

    function createReportCard(report) {
      const card = document.createElement("article");
      card.className = "dashboard-report-card";
      const top = document.createElement("div");
      top.className = "report-card-topline";
      const id = document.createElement("strong");
      id.textContent = report.id || "Sample report";
      const status = document.createElement("span");
      status.className = "report-status-pill" + (isResolved(report) ? " is-resolved" : "");
      status.textContent = report.status || "Status not recorded";
      top.append(id, status);

      const category = document.createElement("h3");
      category.textContent = report.category || "Category not recorded";
      const description = document.createElement("p");
      description.className = "dashboard-description";
      description.textContent = report.description || "No description recorded.";
      const facts = document.createElement("dl");
      facts.className = "report-facts";
      const sla = window.OoruVoiceReports.getReportSlaInfo(report);
      const severity = window.OoruVoiceReports.getReportSeverity(report);
      const upvotes = Math.max(0, Number(report.upvotes) || 0);
      addFact(facts, "Confirmed area", report.location && report.location.address);
      addBadgeFact(facts, "Area / Neighborhood", report.spoken_area || (report.location && report.location.spoken_area) || (report.location && report.location.address), "area-neighborhood-badge");
      addFact(facts, "Ward / Zone", report.ward_or_zone || (report.location && report.location.ward_or_zone));
      addFact(facts, "Location source", report.location_source || (report.location && report.location.location_source));
      addFact(facts, "Language", report.language);
      addFact(facts, "Reported", formatDate(report.timestamp));
      addBadgeFact(facts, "Severity", severity, "severity-badge severity-" + severity.toLowerCase());
      addFact(facts, "SLA target window", sla.label + " (target " + sla.hours + " hrs)", sla.isOverdue ? "sla-window is-overdue" : (sla.isResolved ? "sla-window is-resolved" : "sla-window"));
      addFact(facts, "Community upvotes", String(upvotes));
      addBadgeFact(facts, "Priority", severity + " Priority", "severity-badge severity-" + severity.toLowerCase());
      addFact(facts, "Commuter support", upvotes + " commuters reported this");
      addFact(facts, "Community priority score (demo)", String(getPriorityScore(report)));
      card.append(top, category, description, facts);
      return card;
    }

    function addFact(list, label, value, valueClass) {
      const wrapper = document.createElement("div");
      const term = document.createElement("dt");
      term.textContent = label;
      const detail = document.createElement("dd");
      detail.textContent = value || "Not recorded";
      if (valueClass) detail.className = valueClass;
      wrapper.append(term, detail);
      list.appendChild(wrapper);
    }

    function addBadgeFact(list, label, value, badgeClass) {
      const wrapper = document.createElement("div");
      const term = document.createElement("dt");
      term.textContent = label;
      const detail = document.createElement("dd");
      const badge = document.createElement("span");
      badge.className = badgeClass;
      badge.textContent = value;
      detail.appendChild(badge);
      wrapper.append(term, detail);
      list.appendChild(wrapper);
    }

    function getPriorityScore(report) {
      const severity = window.OoruVoiceReports.getReportSeverity(report);
      const basePoints = severity === "High" ? 3 : (severity === "Medium" ? 2 : 1);
      return basePoints + Math.max(0, Number(report.upvotes) || 0);
    }

    function addMapPin(report) {
      const point = getCoordinates(report);
      if (!point || !map || !markerLayer) return;
      const resolved = isResolved(report);
      const pinColor = resolved ? "#23835e" : "#c85b32";
      const marker = window.L.circleMarker(point, {
        radius: 9,
        color: pinColor,
        fillColor: pinColor,
        fillOpacity: 0.9,
        weight: 2
      }).addTo(markerLayer);
      const popup = document.createElement("div");
      const title = document.createElement("strong");
      const category = document.createElement("p");
      const severity = window.OoruVoiceReports.getReportSeverity(report);
      const severityBadge = document.createElement("span");
      const upvotes = document.createElement("p");
      const track = document.createElement("a");
      title.textContent = report.id || "Sample report";
      category.textContent = report.category || "Issue category not recorded";
      severityBadge.className = "severity-badge severity-" + severity.toLowerCase();
      severityBadge.textContent = severity + " severity";
      upvotes.textContent = "Community upvotes: " + (Math.max(0, Number(report.upvotes) || 0));
      track.href = "tracking.html?reportId=" + encodeURIComponent(report.id || "");
      track.textContent = "Track this report";
      popup.append(title, category, severityBadge, upvotes, track);
      marker.bindPopup(popup);
    }

    function renderRelatedGroups() {
      relatedList.replaceChildren();
      if (!groups.length) {
        const item = document.createElement("p");
        item.className = "no-related-groups";
        item.textContent = "No nearby, same-category sample reports currently meet the suggestion rule.";
        relatedList.appendChild(item);
        return;
      }

      groups.forEach(function (group) {
        const card = document.createElement("article");
        card.className = "related-group-card";
        const heading = document.createElement("h3");
        heading.textContent = group.category + " · " + group.reports.length + " nearby reports";
        const explanation = document.createElement("p");
        explanation.textContent = "These reports are in the same category and within about 1 km. They remain separate reports; a person must review whether they are related.";
        const list = document.createElement("ul");
        group.reports.forEach(function (report) {
          const item = document.createElement("li");
          item.textContent = (report.id || "Report") + " — " + ((report.location && report.location.address) || "Area not recorded");
          list.appendChild(item);
        });
        card.append(heading, explanation, list);
        relatedList.appendChild(card);
      });
    }

    categoryFilter.addEventListener("change", renderReports);
    statusFilter.addEventListener("change", renderReports);
    refreshStatusOptions();
    updateSummaryCounts();
    renderReports();
    renderRelatedGroups();
    const dashboardVoiceCopy = {
      "en-IN": { noAlerts: "There are no active neighborhood alerts right now.", alerts: "Top neighborhood alerts.", noReport: "I could not find a report for this account yet.", resolved: "Your report is resolved. No further action is needed.", open: "Your report is open and awaiting municipal review or action.", dashboard: "You are on the neighborhood dashboard.", listening: "Listening for your command…", noSupport: "Voice recognition is unavailable. Use the filters on this page.", retry: "I couldn't hear that command. Please check microphone access and try again.", all: "Showing all reports." },
      "ta-IN": { noAlerts: "தற்போது அருகிலுள்ள செயலில் உள்ள புகார்கள் இல்லை.", alerts: "அருகிலுள்ள முக்கிய புகார்கள்.", noReport: "இந்தக் கணக்கில் புகார் கிடைக்கவில்லை.", resolved: "உங்கள் புகார் தீர்க்கப்பட்டது. இனி நடவடிக்கை தேவையில்லை.", open: "உங்கள் புகார் நகராட்சி ஆய்வு அல்லது நடவடிக்கைக்காக காத்திருக்கிறது.", dashboard: "நீங்கள் அருகிலுள்ள புகார் முகப்புப் பலகையில் உள்ளீர்கள்.", listening: "உங்கள் கட்டளையைக் கேட்கிறது…", noSupport: "குரல் அறிதல் கிடைக்கவில்லை. இந்தப் பக்க வடிகட்டிகளைப் பயன்படுத்துங்கள்.", retry: "கட்டளை கேட்கவில்லை. மைக்ரோஃபோனைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.", all: "அனைத்து புகார்களையும் காட்டுகிறது." },
      "hi-IN": { noAlerts: "अभी आसपास कोई सक्रिय चेतावनी नहीं है।", alerts: "आस-पास की मुख्य शिकायतें।", noReport: "इस खाते के लिए कोई रिपोर्ट नहीं मिली।", resolved: "आपकी रिपोर्ट हल हो गई है। आगे कार्रवाई की ज़रूरत नहीं है।", open: "आपकी रिपोर्ट नगरपालिका की समीक्षा या कार्रवाई की प्रतीक्षा में है।", dashboard: "आप पड़ोस के डैशबोर्ड पर हैं।", listening: "आपका आदेश सुन रहा है…", noSupport: "आवाज़ पहचान उपलब्ध नहीं है। इस पेज के फ़िल्टर इस्तेमाल करें।", retry: "आदेश सुनाई नहीं दिया। माइक्रोफ़ोन जाँचकर फिर कोशिश करें।", all: "सभी रिपोर्ट दिखा रहा है।" },
      "kn-IN": { noAlerts: "ಈಗ ಸುತ್ತಮುತ್ತ ಸಕ್ರಿಯ ಎಚ್ಚರಿಕೆಗಳಿಲ್ಲ.", alerts: "ನೆರೆಹೊರೆಯ ಪ್ರಮುಖ ವರದಿಗಳು.", noReport: "ಈ ಖಾತೆಗೆ ವರದಿ ಸಿಗಲಿಲ್ಲ.", resolved: "ನಿಮ್ಮ ವರದಿ ಪರಿಹರಿಸಲಾಗಿದೆ. ಮುಂದಿನ ಕ್ರಮ ಅಗತ್ಯವಿಲ್ಲ.", open: "ನಿಮ್ಮ ವರದಿ ನಗರಸಭೆಯ ಪರಿಶೀಲನೆ ಅಥವಾ ಕ್ರಮಕ್ಕಾಗಿ ಕಾಯುತ್ತಿದೆ.", dashboard: "ನೀವು ನೆರೆಹೊರೆಯ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ನಲ್ಲಿದ್ದೀರಿ.", listening: "ನಿಮ್ಮ ಆದೇಶ ಕೇಳುತ್ತಿದೆ…", noSupport: "ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ಲಭ್ಯವಿಲ್ಲ. ಈ ಪುಟದ ಫಿಲ್ಟರ್ ಬಳಸಿ.", retry: "ಆದೇಶ ಕೇಳಿಸಲಿಲ್ಲ. ಮೈಕ್ರೊಫೋನ್ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.", all: "ಎಲ್ಲ ವರದಿಗಳನ್ನು ತೋರಿಸುತ್ತಿದೆ." },
      "te-IN": { noAlerts: "ప్రస్తుతం పరిసరాల్లో క్రియాశీల హెచ్చరికలు లేవు.", alerts: "పరిసరాల్లో ముఖ్యమైన నివేదికలు.", noReport: "ఈ ఖాతాకు నివేదిక కనిపించలేదు.", resolved: "మీ నివేదిక పరిష్కరించబడింది. తదుపరి చర్య అవసరం లేదు.", open: "మీ నివేదిక మున్సిపల్ సమీక్ష లేదా చర్య కోసం వేచి ఉంది.", dashboard: "మీరు పరిసరాల డాష్‌బోర్డ్‌లో ఉన్నారు.", listening: "మీ ఆదేశం వింటున్నాను…", noSupport: "వాయిస్ గుర్తింపు లేదు. ఈ పేజీ ఫిల్టర్లను ఉపయోగించండి.", retry: "ఆదేశం వినిపించలేదు. మైక్రోఫోన్ చూసి మళ్లీ ప్రయత్నించండి.", all: "అన్ని నివేదికలను చూపిస్తోంది." },
      "ml-IN": { noAlerts: "ഇപ്പോൾ സമീപത്ത് സജീവ മുന്നറിയിപ്പുകളില്ല.", alerts: "പ്രദേശത്തെ പ്രധാന റിപ്പോർട്ടുകൾ.", noReport: "ഈ അക്കൗണ്ടിന് റിപ്പോർട്ട് കണ്ടെത്തിയില്ല.", resolved: "നിങ്ങളുടെ റിപ്പോർട്ട് പരിഹരിച്ചു. ഇനി നടപടി ആവശ്യമില്ല.", open: "നിങ്ങളുടെ റിപ്പോർട്ട് നഗരസഭയുടെ പരിശോധനയ്ക്കായി കാത്തിരിക്കുന്നു.", dashboard: "നിങ്ങൾ പ്രദേശത്തെ ഡാഷ്ബോർഡിലാണ്.", listening: "നിങ്ങളുടെ കമാൻഡ് കേൾക്കുന്നു…", noSupport: "ശബ്ദ തിരിച്ചറിയൽ ലഭ്യമല്ല. ഈ പേജിലെ ഫിൽട്ടറുകൾ ഉപയോഗിക്കുക.", retry: "കമാൻഡ് കേട്ടില്ല. മൈക്രോഫോൺ പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക.", all: "എല്ലാ റിപ്പോർട്ടുകളും കാണിക്കുന്നു." }
    };
    function dashboardLocale() { return window.OoruVoiceVoice ? window.OoruVoiceVoice.getLanguage().code : "en-IN"; }
    function dashboardText(key) { return (dashboardVoiceCopy[dashboardLocale()] || dashboardVoiceCopy["en-IN"])[key]; }
    function dashboardButtonLabel() {
      return { "en-IN": "🎙 Listen to Updates / Ask Status", "ta-IN": "🎙 புதுப்பிப்புகளைக் கேளுங்கள்", "hi-IN": "🎙 अपडेट सुनें / स्थिति पूछें", "kn-IN": "🎙 ನವೀಕರಣ ಕೇಳಿ / ಸ್ಥಿತಿ ಕೇಳಿ", "te-IN": "🎙 అప్‌డేట్ వినండి / స్థితి అడగండి", "ml-IN": "🎙 അപ്‌ഡേറ്റുകൾ കേൾക്കുക / നില ചോദിക്കുക" }[dashboardLocale()];
    }
    function sayVoice(text) { if (window.OoruVoiceVoice) window.OoruVoiceVoice.speak(text); }
    function categoryForKey(key) {
      return { pothole: "Pothole / Road damage", garbage: "Garbage accumulation", water_leakage: "Water leakage", streetlight: "Streetlight", drainage: "Blocked drainage" }[key] || "";
    }
    function runDashboardVoiceCommand(command) {
      if (command.intent === "dashboard") { sayVoice(dashboardText("dashboard")); return; }
      if (command.intent === "filter") {
        categoryFilter.value = categoryForKey(command.category);
        statusFilter.value = "";
        renderReports();
        const label = command.category && window.OoruVoiceVoice ? window.OoruVoiceVoice.categoryLabel(command.category) : dashboardText("all");
        sayVoice(command.category ? window.OoruVoiceVoice.text("category", { category: label }) : dashboardText("all"));
        document.getElementById("map-title").scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      if (command.intent !== "alerts") return;
      const alerts = allReports.filter(isOpen).sort(function (a, b) {
        const priority = function (item) { return window.OoruVoiceReports.getReportSeverity(item) === "High" ? 2 : 1; };
        return priority(b) - priority(a) || (Number(b.upvotes) || 0) - (Number(a.upvotes) || 0);
      }).slice(0, 3);
      if (!alerts.length) { sayVoice(dashboardText("noAlerts")); return; }
      const briefing = dashboardText("alerts") + " " + alerts.map(function (item, index) {
        const key = window.OoruVoiceVoice && window.OoruVoiceVoice.matchCategory(item.category) || "";
        const categoryLabel = key && window.OoruVoiceVoice ? window.OoruVoiceVoice.categoryLabel(key) : item.category;
        const area = item.location && item.location.address || "";
        return (index + 1) + ". " + categoryLabel + (area ? " — " + area : "") + ".";
      }).join(" ");
      sayVoice(briefing);
      document.getElementById("recent-title").scrollIntoView({ behavior: "smooth" });
    }
    window.addEventListener("ooruvoice:dashboard-command", function (event) { runDashboardVoiceCommand(event.detail || {}); });
    const voiceStatusButton = document.getElementById("dashboard-voice-status");
    if (voiceStatusButton) voiceStatusButton.addEventListener("click", function () {
      voiceStatusButton.textContent = dashboardButtonLabel();
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { sayVoice(dashboardText("noSupport")); return; }
      const recognition = new SR();
      recognition.lang = dashboardLocale(); recognition.continuous = false; recognition.interimResults = true;
      voiceStatusButton.textContent = dashboardText("listening");
      recognition.onresult = function (event) {
        const result = event.results[event.results.length - 1];
        if (!result.isFinal) return;
        const query = String(result[0].transcript || "").trim();
        voiceStatusButton.textContent = dashboardButtonLabel();
        if (window.OoruVoiceVoice) window.OoruVoiceVoice.handleCommand(query);
      };
      recognition.onerror = function () { voiceStatusButton.textContent = dashboardButtonLabel(); sayVoice(dashboardText("retry")); };
      recognition.onend = function () { voiceStatusButton.textContent = dashboardButtonLabel(); };
      try { recognition.start(); } catch (error) { voiceStatusButton.textContent = dashboardButtonLabel(); sayVoice(dashboardText("retry")); }
    });
    if (voiceStatusButton) voiceStatusButton.textContent = dashboardButtonLabel();
    window.addEventListener("storage", function (event) {
      if (!event.key || event.key === "ooruVoice.sampleReports") refreshDashboardData();
    });

    function isResolved(report) {
      const status = String(report.status || "").toLowerCase();
      return status.includes("resolved") || status.includes("closed");
    }

    function isOpen(report) { return !isResolved(report); }

    function formatDate(value) {
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? "Date not recorded" : date.toLocaleString();
    }

    function getCoordinates(report) {
      const location = report.location || {};
      const latitude = Number(location.latitude ?? location.lat);
      const longitude = Number(location.longitude ?? location.lng);
      return Number.isFinite(latitude) && Number.isFinite(longitude) ? [latitude, longitude] : null;
    }

    function findRelatedGroups(reports) {
      const usedIds = new Set();
      const related = [];
      reports.forEach(function (anchor, anchorIndex) {
        if (usedIds.has(anchor.id) || !anchor.category || !getCoordinates(anchor)) return;
        const nearby = [anchor];
        reports.forEach(function (candidate, candidateIndex) {
          if (candidateIndex <= anchorIndex || usedIds.has(candidate.id) || candidate.category !== anchor.category) return;
          const point = getCoordinates(candidate);
          if (point && distanceMeters(getCoordinates(anchor), point) <= 1000) nearby.push(candidate);
        });
        if (nearby.length > 1) {
          nearby.forEach(function (report) { usedIds.add(report.id); });
          related.push({ category: anchor.category, reports: nearby });
        }
      });
      return related;
    }

    function distanceMeters(first, second) {
      const radians = function (degrees) { return degrees * Math.PI / 180; };
      const lat1 = radians(first[0]);
      const lat2 = radians(second[0]);
      const deltaLat = lat2 - lat1;
      const deltaLng = radians(second[1] - first[1]);
      const haversine = Math.sin(deltaLat / 2) ** 2
        + Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) ** 2;
      return 6371000 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
    }
  });
})();
