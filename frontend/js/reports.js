/* Review page: map pin, validation, and sample report storage. */
(function () {
  "use strict";

  const CHENNAI_START = [13.0827, 80.2707];
  const REPORTS_KEY = "ooruVoice.sampleReports";
  const API_ROOT = (typeof API_BASE_URL === "string" ? API_BASE_URL : "http://127.0.0.1:8000").replace(/\/$/, "");
  const SAMPLE_REPORTS = [
    {
      id: "OV-2026-101",
      category: "Pothole / Road damage",
      description: "A deep pothole is making it difficult for two-wheelers to turn safely.",
      location: { address: "Teynampet, near the bus stop", latitude: 13.0405, longitude: 80.2461 },
      language: "English",
      timestamp: "2026-11-24T08:25:00.000Z",
      status: "In Progress (Sample Data)",
      sampleData: true,
      statusHistory: [
        { timestamp: "2026-11-24T08:25:00.000Z", status: "Submitted (Sample Data)" },
        { timestamp: "2026-11-25T10:10:00.000Z", status: "In Progress (Sample Data)" }
      ]
    },
    {
      id: "OV-2026-102",
      category: "Pothole / Road damage",
      description: "Loose road surface and a pothole close to the Teynampet junction.",
      location: { address: "Anna Salai, near Teynampet junction", latitude: 13.0378, longitude: 80.2433 },
      language: "தமிழ்",
      timestamp: "2026-11-25T07:40:00.000Z",
      status: "Submitted (Sample Data)",
      sampleData: true,
      statusHistory: [{ timestamp: "2026-11-25T07:40:00.000Z", status: "Submitted (Sample Data)" }]
    },
    {
      id: "OV-2026-103",
      category: "Garbage accumulation",
      description: "Uncollected bags have gathered beside the market entrance.",
      location: { address: "Mylapore, near the market entrance", latitude: 13.0352, longitude: 80.2672 },
      language: "हिन्दी",
      timestamp: "2026-11-23T06:15:00.000Z",
      status: "Submitted (Sample Data)",
      sampleData: true,
      statusHistory: [{ timestamp: "2026-11-23T06:15:00.000Z", status: "Submitted (Sample Data)" }]
    },
    {
      id: "OV-2026-104",
      category: "Garbage accumulation",
      description: "Garbage is overflowing from the public bin near the same market area.",
      location: { address: "Mylapore, Luz Corner area", latitude: 13.0318, longitude: 80.2691 },
      language: "English",
      timestamp: "2026-11-25T09:30:00.000Z",
      status: "In Progress (Sample Data)",
      sampleData: true,
      statusHistory: [
        { timestamp: "2026-11-25T09:30:00.000Z", status: "Submitted (Sample Data)" },
        { timestamp: "2026-11-26T04:20:00.000Z", status: "In Progress (Sample Data)" }
      ]
    },
    {
      id: "OV-2026-105",
      category: "Water leakage",
      description: "Water is flowing from a damaged pipe along the roadside.",
      location: { address: "Nungambakkam, near the library", latitude: 13.0604, longitude: 80.2446 },
      language: "English",
      timestamp: "2026-11-22T12:05:00.000Z",
      status: "Submitted (Sample Data)",
      sampleData: true,
      statusHistory: [{ timestamp: "2026-11-22T12:05:00.000Z", status: "Submitted (Sample Data)" }]
    },
    {
      id: "OV-2026-106",
      category: "Electricity / Streetlight",
      description: "The streetlight at this crossing has not turned on after dark.",
      location: { address: "Adyar, near the signal", latitude: 13.0012, longitude: 80.2565 },
      language: "தமிழ்",
      timestamp: "2026-11-20T14:35:00.000Z",
      status: "Resolved (Sample Data)",
      sampleData: true,
      statusHistory: [
        { timestamp: "2026-11-20T14:35:00.000Z", status: "Submitted (Sample Data)" },
        { timestamp: "2026-11-21T08:00:00.000Z", status: "In Progress (Sample Data)" },
        { timestamp: "2026-11-24T11:15:00.000Z", status: "Resolved (Sample Data)" }
      ]
    },
    {
      id: "OV-2026-107",
      category: "Blocked drainage",
      description: "Rainwater is not draining through the covered roadside channel.",
      location: { address: "Velachery, near the park entrance", latitude: 12.9796, longitude: 80.2208 },
      language: "हिन्दी",
      timestamp: "2026-11-21T05:45:00.000Z",
      status: "In Progress (Sample Data)",
      sampleData: true,
      statusHistory: [
        { timestamp: "2026-11-21T05:45:00.000Z", status: "Submitted (Sample Data)" },
        { timestamp: "2026-11-22T07:10:00.000Z", status: "In Progress (Sample Data)" }
      ]
    }
  ];

  function getStoredReports() {
    try {
      const reports = JSON.parse(localStorage.getItem(REPORTS_KEY) || "[]");
      return Array.isArray(reports) ? reports : [];
    } catch (error) {
      return [];
    }
  }

  function categorySlug(value) {
    const normalized = String(value || "other").trim().toLowerCase();
    const aliases = {
      "pothole / road damage": "pothole",
      "garbage accumulation": "garbage",
      "water leakage": "water_leakage",
      "streetlight": "streetlight",
      "streetlight / electricity": "streetlight",
      "electricity / streetlight": "streetlight",
      "blocked drainage": "drainage",
      "other": "other"
    };
    return aliases[normalized] || normalized.replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  }

  function fromBackendReport(report) {
    if (!report || typeof report !== "object") return null;
    const categories = {
      pothole: "Pothole / Road damage",
      garbage: "Garbage accumulation",
      water_leakage: "Water leakage",
      streetlight: "Electricity / Streetlight",
      drainage: "Blocked drainage",
      other: "Other"
    };
    const backendCategory = String(report.category || "other");
    return Object.assign({}, report, {
      id: String(report.id || ""),
      category: categories[backendCategory] || backendCategory,
      location: {
        address: report.location_text || (report.location && report.location.address) || "",
        latitude: report.latitude ?? (report.location && report.location.latitude),
        longitude: report.longitude ?? (report.location && report.location.longitude)
      },
      timestamp: report.created_at || report.timestamp || "",
      statusHistory: (report.status_history || report.statusHistory || []).map(function (entry) {
        return {
          timestamp: entry.updated_at || entry.timestamp || "",
          status: entry.status || "",
          note: entry.note || "",
          updated_by: entry.updated_by || ""
        };
      }),
      sampleData: false
    });
  }

  async function apiRequest(path, options) {
    if (window.OoruVoiceApi && window.OoruVoiceApi.request) {
      return window.OoruVoiceApi.request(path, Object.assign({
        headers: { "Accept": "application/json", "Content-Type": "application/json" }
      }, options || {}));
    }
    const response = await fetch(API_ROOT + path, Object.assign({
      headers: { "Accept": "application/json", "Content-Type": "application/json" }
    }, options || {}));
    if (!response.ok) throw new Error("Backend request failed (" + response.status + ")");
    return response.status === 204 ? null : response.json();
  }

  async function refreshReportsFromBackend() {
    const response = await apiRequest("/api/reports");
    if (!Array.isArray(response)) throw new Error("Unexpected reports response");
    const backendReports = response.map(fromBackendReport).filter(Boolean);
    try {
      const localReports = getStoredReports();
      const merged = new Map(localReports.filter(function (report) { return report && report.id; })
        .map(function (report) { return [String(report.id), report]; }));
      backendReports.forEach(function (report) {
        const existing = merged.get(report.id) || {};
        const combined = Object.assign({}, existing, report);
        if (!combined.timestamp) combined.timestamp = existing.timestamp || "";
        if (!combined.statusHistory || !combined.statusHistory.length) combined.statusHistory = existing.statusHistory || [];
        if (!combined.photoEvidence && existing.photoEvidence) combined.photoEvidence = existing.photoEvidence;
        if (!combined.reporter && existing.reporter) combined.reporter = existing.reporter;
        merged.set(report.id, combined);
      });
      localStorage.setItem(REPORTS_KEY, JSON.stringify(Array.from(merged.values())));
    } catch (error) {
      // Keep the live response usable even when browser storage is unavailable.
    }
    return backendReports;
  }

  function getReportSeverity(report) {
    const upvotes = Math.max(0, Number(report && report.upvotes) || 0);
    if (upvotes >= 3) return "High";
    const savedSeverity = String(report && report.severity || "");
    if (["High", "Medium", "Low"].includes(savedSeverity)) return savedSeverity;
    const category = String(report && report.category || "").toLowerCase().replace(/[^a-z]/g, "");
    if (category.includes("waterleakage") || category.includes("blockagedrainage")) return "High";
    if (category.includes("pothole") || category.includes("roaddamage")
      || category.includes("streetlight") || category.includes("electricity")) return "Medium";
    return "Low";
  }

  function getReportSlaHours(report) {
    const severity = getReportSeverity(report);
    if (severity === "High") return 24;
    if (severity === "Medium") return 48;
    return 72;
  }

  function formatDuration(milliseconds) {
    const totalMinutes = Math.max(1, Math.ceil(Math.abs(milliseconds) / 60000));
    const days = Math.floor(totalMinutes / 1440);
    const hours = Math.floor((totalMinutes % 1440) / 60);
    const minutes = totalMinutes % 60;
    if (days) return days + "d " + hours + "h";
    if (hours) return hours + "h " + minutes + "m";
    return minutes + "m";
  }

  function getReportSlaInfo(report, nowValue) {
    const status = String(report && report.status || "").toLowerCase();
    const severity = getReportSeverity(report);
    const hours = getReportSlaHours(report);
    if (status.includes("resolved") || status.includes("closed")) {
      return { severity: severity, hours: hours, dueAt: report.slaDueAt || "", label: "Resolved", isOverdue: false, isResolved: true };
    }

    const submittedAt = new Date(report && report.timestamp || "").getTime();
    const savedDueAt = new Date(report && report.slaDueAt || "").getTime();
    const dueAtMs = Number.isFinite(savedDueAt) && savedDueAt > 0
      ? savedDueAt
      : (Number.isFinite(submittedAt) && submittedAt > 0 ? submittedAt + hours * 60 * 60 * 1000 : NaN);
    if (!Number.isFinite(dueAtMs)) {
      return { severity: severity, hours: hours, dueAt: "", label: "Target: " + hours + " hrs", isOverdue: false, isResolved: false };
    }
    const remaining = dueAtMs - (nowValue || Date.now());
    const overdue = remaining < 0;
    return {
      severity: severity,
      hours: hours,
      dueAt: new Date(dueAtMs).toISOString(),
      label: overdue ? "Overdue by " + formatDuration(remaining) : formatDuration(remaining) + " left",
      isOverdue: overdue,
      isResolved: false
    };
  }

  function saveStoredReport(report) {
    if (!report || !report.id) return false;
    try {
      const reports = getStoredReports();
      const index = reports.findIndex(function (item) { return item && item.id === report.id; });
      if (index === -1) reports.unshift(report);
      else reports[index] = report;
      localStorage.setItem(REPORTS_KEY, JSON.stringify(reports));
      return true;
    } catch (error) {
      return false;
    }
  }

  function replaceStoredReport(previousId, report) {
    if (!report || !report.id) return false;
    try {
      const reports = getStoredReports().filter(function (item) {
        return !item || String(item.id) !== String(previousId);
      });
      reports.unshift(report);
      localStorage.setItem(REPORTS_KEY, JSON.stringify(reports));
      return true;
    } catch (error) {
      return false;
    }
  }

  function upvoteReport(reportId) {
    const report = getAllReports().find(function (item) { return item && item.id === reportId; });
    if (!report) return { ok: false, message: "That report could not be found in this browser." };
    const user = window.OoruVoice && window.OoruVoice.getUser ? window.OoruVoice.getUser() : null;
    let voterId = user && user.accountId ? "account:" + user.accountId : "";
    try {
      if (!voterId) {
        voterId = localStorage.getItem("ooruvoice_voter_id") || "";
        if (!voterId) {
          voterId = "local:" + (window.crypto && window.crypto.randomUUID
            ? window.crypto.randomUUID()
            : Date.now().toString(36) + Math.random().toString(36).slice(2));
          localStorage.setItem("ooruvoice_voter_id", voterId);
        }
      }
    } catch (error) {
      return { ok: false, message: "This browser could not remember your support. Please try again." };
    }

    report.upvotes = Math.max(0, Number(report.upvotes) || 0);
    report.upvotedBy = Array.isArray(report.upvotedBy) ? report.upvotedBy : [];
    if (report.upvotedBy.includes(voterId)) {
      return { ok: true, alreadyVoted: true, upvotes: report.upvotes, report: report };
    }

    const wasHigh = getReportSeverity(report) === "High";
    report.upvotes += 1;
    report.upvotedBy.push(voterId);
    if (!wasHigh && report.upvotes >= 3) {
      report.severity = "High";
      report.slaHours = 24;
      report.slaDueAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      report.severityEscalatedAt = new Date().toISOString();
    }
    if (!saveStoredReport(report)) {
      return { ok: false, message: "This browser could not save your support. Please try again." };
    }
    return { ok: true, alreadyVoted: false, upvotes: report.upvotes, report: report };
  }

  function hasCurrentUserUpvoted(report) {
    if (!report || !Array.isArray(report.upvotedBy)) return false;
    try {
      const user = window.OoruVoice && window.OoruVoice.getUser ? window.OoruVoice.getUser() : null;
      const accountId = user && user.accountId ? "account:" + user.accountId : "";
      const localVoterId = accountId || localStorage.getItem("ooruvoice_voter_id") || "";
      return Boolean(localVoterId && report.upvotedBy.includes(localVoterId));
    } catch (error) {
      return false;
    }
  }

  window.OoruVoiceReports = {
    getSampleReports: function () { return SAMPLE_REPORTS.slice(); },
    getStoredReports: getStoredReports,
    getAllReports: getAllReports,
    normalizeBackendReport: fromBackendReport,
    refreshFromBackend: refreshReportsFromBackend,
    createBackendReport: async function (report) {
      const location = report.location || {};
      const payload = {
        language: report.languageCode || report.language || "en",
        description: report.description,
        category: categorySlug(report.category),
        location_text: location.address || report.location_text || "",
        latitude: location.latitude ?? report.latitude ?? null,
        longitude: location.longitude ?? report.longitude ?? null,
        location_confirmed: Boolean(report.location_confirmed !== undefined ? report.location_confirmed : true)
      };
      return fromBackendReport(await apiRequest("/api/reports", { method: "POST", body: JSON.stringify(payload) }));
    },
    getBackendReport: async function (reportId) {
      return fromBackendReport(await apiRequest("/api/reports/" + encodeURIComponent(reportId)));
    },
    classifyText: async function (text, language) {
      return apiRequest("/api/ai/classify", { method: "POST", body: JSON.stringify({ text: text, language: language || "en" }) });
    },
    reviewBackendGroup: async function (group, decision) {
      const payload = {
        title: group.suggested_title || group.title || "Related community reports",
        category: categorySlug(group.category),
        report_ids: group.report_ids || (group.reports || []).map(function (report) { return report.id; }),
        decision: decision,
        reviewed_by: "community-reviewer"
      };
      function persistLocalReview() {
        const saved = JSON.parse(localStorage.getItem("ooruVoice.groupReviews") || "[]");
        const key = payload.report_ids.slice().sort().join("|");
        const existing = saved.findIndex(function (item) { return item.key === key; });
        const review = { key: key, decision: decision, title: payload.title, category: payload.category, report_ids: payload.report_ids, reviewed_at: new Date().toISOString() };
        if (existing >= 0) saved[existing] = review;
        else saved.unshift(review);
        localStorage.setItem("ooruVoice.groupReviews", JSON.stringify(saved));
      }
      try {
        const response = await apiRequest("/api/groups/review", { method: "POST", body: JSON.stringify(payload) });
        try { persistLocalReview(); } catch (storageError) { /* The backend review has already succeeded. */ }
        return response;
      } catch (error) {
        try {
          persistLocalReview();
        } catch (storageError) {
          throw error;
        }
        return { local_only: true, review_status: decision };
      }
    },
    getReportSeverity: getReportSeverity,
    getReportSlaHours: getReportSlaHours,
    getReportSlaInfo: getReportSlaInfo,
    saveReport: saveStoredReport,
    replaceReportId: replaceStoredReport,
    upvoteReport: upvoteReport,
    hasCurrentUserUpvoted: hasCurrentUserUpvoted
  };

  function getAllReports() {
    const reportsById = new Map();
    SAMPLE_REPORTS.forEach(function (report) { reportsById.set(report.id, Object.assign({}, report)); });
    getStoredReports().forEach(function (report) {
      if (report && report.id) reportsById.set(String(report.id), report);
    });
    return Array.from(reportsById.values());
  }

  document.addEventListener("DOMContentLoaded", function () {
    refreshReportsFromBackend().catch(function () {
      // Browser samples and saved reports remain the offline fallback.
    });
  });

  document.addEventListener("DOMContentLoaded", function () {
    if (!document.getElementById("review-form")) return;

    const form = document.getElementById("review-form");
    const description = document.getElementById("review-description");
    const category = document.getElementById("report-category");
    const address = document.getElementById("report-address");
    const locationDetails = document.getElementById("location-details");
    const useLocationButton = document.getElementById("use-location");
    const locationMessage = document.getElementById("location-message");
    const coordinatesRow = document.getElementById("coordinates-row");
    const coordinatesText = document.getElementById("coordinates-text");
    const mapLoadError = document.getElementById("map-load-error");
    const submitError = document.getElementById("submit-error");
    const confirmation = document.getElementById("confirmation-card");
    const reportIdOutput = document.getElementById("confirmation-id");

    let map = null;
    let marker = null;
    let confirmedCoordinates = null;
    let classifyTimer = null;

    description.addEventListener("input", function () {
      window.clearTimeout(classifyTimer);
      classifyTimer = window.setTimeout(async function () {
        if (category.value || description.value.trim().length < 3 || !window.OoruVoiceReports.classifyText) return;
        try {
          const result = await window.OoruVoiceReports.classifyText(description.value.trim(), "en");
          const option = Array.from(category.options).find(function (item) {
            return categorySlug(item.value) === categorySlug(result.suggested_category);
          });
          if (option && !category.value) category.value = option.value;
          saveCurrentDraft();
        } catch (error) {
          // Classification is optional; leave the local review flow available.
        }
      }, 500);
    });

    const draft = window.OoruVoice ? window.OoruVoice.getDraftReport() : null;
    if (draft && typeof draft.transcript === "string") description.value = draft.transcript;
    if (draft && typeof draft.category === "string") category.value = draft.category;
    if (draft && typeof draft.address === "string") address.value = draft.address;

    function showLocationError(message) {
      locationMessage.textContent = message;
      locationMessage.dataset.state = "error";
    }

    function formatCoordinates(point) {
      return point.lat.toFixed(5) + ", " + point.lng.toFixed(5);
    }

    function confirmPin(point) {
      confirmedCoordinates = { lat: point.lat, lng: point.lng };
      coordinatesText.textContent = formatCoordinates(confirmedCoordinates);
      coordinatesRow.hidden = false;
      locationMessage.textContent = "Pin placed. Drag it to adjust, and add an address or landmark below.";
      locationMessage.dataset.state = "success";
      document.getElementById("location-error").hidden = true;
      saveCurrentDraft();
    }

    function addOrMoveMarker(point) {
      if (!map || !window.L) return;

      if (!marker) {
        marker = window.L.marker(point, { draggable: true }).addTo(map);
        marker.bindPopup("Issue location — drag to adjust");
        marker.on("dragend", function (event) {
          confirmPin(event.target.getLatLng());
        });
      } else {
        marker.setLatLng(point);
      }

      confirmPin(point);
    }

    function saveCurrentDraft() {
      if (!window.OoruVoice) return;
      const currentDraft = window.OoruVoice.getDraftReport() || {};
      window.OoruVoice.saveDraftReport({
        ...currentDraft,
        transcript: description.value,
        category: category.value,
        address: address.value,
        location: confirmedCoordinates
      });
    }

    function initializeMap() {
      if (!window.L || !document.getElementById("report-map")) {
        mapLoadError.hidden = false;
        showLocationError("The map is unavailable. You can retry after checking your connection.");
        useLocationButton.disabled = true;
        return;
      }

      map = window.L.map("report-map", { scrollWheelZoom: false }).setView(CHENNAI_START, 12);
      window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }).addTo(map);
      map.on("click", function (event) {
        addOrMoveMarker(event.latlng);
      });

      if (draft && draft.location && Number.isFinite(draft.location.lat) && Number.isFinite(draft.location.lng)) {
        map.setView([draft.location.lat, draft.location.lng], 15);
        addOrMoveMarker(draft.location);
      }
    }

    function getStoredReports() {
      return window.OoruVoiceReports.getStoredReports();
    }

    function makeSampleId(reports) {
      const year = new Date().getFullYear();
      const prefix = "OV-" + year + "-";
      const greatestSequence = reports.reduce(function (highest, report) {
        if (!report || typeof report.id !== "string" || !report.id.startsWith(prefix)) return highest;
        const sequence = Number(report.id.slice(prefix.length));
        return Number.isInteger(sequence) ? Math.max(highest, sequence) : highest;
      }, 0);
      return prefix + String(greatestSequence + 1).padStart(3, "0");
    }

    function showFieldErrors() {
      const missingDescription = !description.value.trim();
      const missingCategory = !category.value;
      const missingLocation = !confirmedCoordinates || !address.value.trim();
      document.getElementById("description-error").hidden = !missingDescription;
      document.getElementById("category-error").hidden = !missingCategory;
      document.getElementById("location-error").hidden = !missingLocation;

      if (missingDescription) {
        document.getElementById("description-details").open = true;
        description.focus();
      } else if (missingCategory) {
        document.getElementById("category-details").open = true;
        category.focus();
      }
      else if (missingLocation) {
        document.getElementById("location-details").open = true;
        if (!confirmedCoordinates) document.getElementById("report-map").scrollIntoView({ behavior: "smooth", block: "center" });
        else address.focus();
      }
      return !(missingDescription || missingCategory || missingLocation);
    }

    initializeMap();

    locationDetails.addEventListener("toggle", function () {
      if (map && locationDetails.open) {
        window.setTimeout(function () { map.invalidateSize(); }, 100);
      }
    });

    useLocationButton.addEventListener("click", function () {
      if (!navigator.geolocation) {
        showLocationError("Location is not available in this browser. Click the map to place a pin instead.");
        return;
      }

      useLocationButton.disabled = true;
      locationMessage.textContent = "Requesting your location…";
      locationMessage.dataset.state = "info";
      navigator.geolocation.getCurrentPosition(function (position) {
        const point = {
          lat: position.coords.latitude,
          lng: position.coords.longitude
        };
        map.setView(point, 16);
        addOrMoveMarker(point);
        useLocationButton.disabled = false;
      }, function (error) {
        const messages = {
          1: "Location permission was denied. You can click the map to place a pin manually.",
          2: "Your location could not be found. You can click the map to place a pin manually.",
          3: "Finding your location took too long. Try again or click the map to place a pin."
        };
        showLocationError(messages[error.code] || "Location could not be read. You can click the map to place a pin.");
        useLocationButton.disabled = false;
      }, {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0
      });
    });

    description.addEventListener("input", saveCurrentDraft);
    category.addEventListener("change", saveCurrentDraft);
    address.addEventListener("input", saveCurrentDraft);

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      submitError.hidden = true;
      if (!showFieldErrors()) return;

      const reports = getStoredReports();
      const selectedLanguage = window.OoruVoice ? window.OoruVoice.getSelectedLanguage() : null;
      const submittedAt = new Date().toISOString();
      let sampleReport = {
        id: makeSampleId(reports),
        timestamp: submittedAt,
        description: description.value.trim(),
        category: category.value,
        language: selectedLanguage ? selectedLanguage.label : "Not recorded",
        languageCode: selectedLanguage ? selectedLanguage.code : "",
        location: {
          address: address.value.trim(),
          latitude: confirmedCoordinates.lat,
          longitude: confirmedCoordinates.lng
        },
        status: "Submitted (Sample Data)",
        sampleData: true,
        statusHistory: [{ timestamp: submittedAt, status: "Submitted (Sample Data)" }]
      };

      try {
        localStorage.setItem(REPORTS_KEY, JSON.stringify([sampleReport, ...reports]));
      } catch (error) {
        submitError.hidden = false;
        return;
      }

      try {
        const localReportId = sampleReport.id;
        const backendReport = await window.OoruVoiceReports.createBackendReport(Object.assign({}, sampleReport, {
          location_confirmed: true
        }));
        sampleReport = Object.assign(sampleReport, backendReport, {
          location: { address: backendReport.location.address, latitude: confirmedCoordinates.lat, longitude: confirmedCoordinates.lng },
          timestamp: submittedAt,
          statusHistory: backendReport.statusHistory,
          sampleData: false
        });
        window.OoruVoiceReports.replaceReportId(localReportId, sampleReport);
      } catch (error) {
        // The report is already saved locally; retain the sample ID when the API is unavailable.
      }

      reportIdOutput.textContent = sampleReport.id;
      form.hidden = true;
      document.querySelector(".review-heading").hidden = true;
      document.querySelector(".review-main > .back-link").hidden = true;
      confirmation.hidden = false;
      confirmation.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  document.addEventListener("DOMContentLoaded", function () {
    const trackingForm = document.getElementById("tracking-form");
    if (!trackingForm) return;

    const reportIdInput = document.getElementById("tracking-report-id");
    const message = document.getElementById("tracking-message");
    const result = document.getElementById("tracking-result");
    const requestedReportId = new URLSearchParams(window.location.search).get("reportId");
    if (requestedReportId) reportIdInput.value = requestedReportId;

    function formatDate(value) {
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? "Time not recorded" : date.toLocaleString();
    }

    function addDetail(container, label, value, valueClass) {
      const row = document.createElement("div");
      row.className = "tracking-detail";
      const heading = document.createElement("span");
      heading.textContent = label;
      const detail = document.createElement("strong");
      detail.textContent = value || "Not recorded";
      if (valueClass) detail.className = valueClass;
      row.append(heading, detail);
      container.appendChild(row);
    }

    function addBadgeDetail(container, label, value, badgeClass) {
      const row = document.createElement("div");
      row.className = "tracking-detail";
      const heading = document.createElement("span");
      heading.textContent = label;
      const detail = document.createElement("strong");
      const badge = document.createElement("span");
      badge.className = badgeClass;
      badge.textContent = value;
      detail.appendChild(badge);
      row.append(heading, detail);
      container.appendChild(row);
    }

    trackingForm.addEventListener("submit", function (event) {
      event.preventDefault();
      const requestedId = reportIdInput.value.trim().toUpperCase();
      const reports = window.OoruVoiceReports ? window.OoruVoiceReports.getAllReports() : [];
      let report = reports.find(function (item) {
        return item && typeof item.id === "string" && item.id.toUpperCase() === requestedId;
      });

      result.replaceChildren();
      result.hidden = true;

      (async function () {
        try {
          const liveReport = await window.OoruVoiceReports.getBackendReport(requestedId);
          const localReport = report;
          report = Object.assign({}, localReport || {}, liveReport);
          if (!report.timestamp && localReport) report.timestamp = localReport.timestamp;
          window.OoruVoiceReports.saveReport(report);
        } catch (error) {
          // Fall back to the browser copy for sample IDs and offline use.
        }

        renderTrackingReport(report);
      })();

      function renderTrackingReport(report) {

      if (!report) {
        message.hidden = false;
        message.dataset.state = "error";
        message.textContent = "We couldn’t find that report ID in this browser’s sample reports. Check the ID or try one shown on the sample dashboard.";
        return;
      }

      message.hidden = true;
      const heading = document.createElement("h2");
      heading.textContent = "Report " + report.id;
      const note = document.createElement("p");
      note.className = "tracking-sample-note";
      const portalStatus = String(report.officialPortalStatus || "").toUpperCase();
      const hasGovernmentReference = Boolean(report.gov_reference_id);
      const hasLegacySimulation = Boolean(report.officialPortalReferenceId);
      if (hasGovernmentReference || portalStatus === "FILED_ON_GOV_PORTAL" || portalStatus === "SUBMITTED_TO_GOV_PORTAL") {
        note.textContent = "The government portal submission status below came from the backend response. Later community updates may not be available.";
      } else if (portalStatus === "AWAITING_VERIFICATION") {
        note.textContent = "The report is saved in this browser. The backend says the portal needs OTP or CAPTCHA verification before filing can finish.";
      } else if (portalStatus === "AWAITING_USER_PERMISSION") {
        note.textContent = "The report is saved locally and prepared for the portal. It is not submitted until you approve.";
      } else if (portalStatus === "AWAITING_MANUAL_VERIFICATION") {
        note.textContent = "The report is saved locally. Complete the portal's CAPTCHA or OTP yourself before checking its status again.";
      } else if (portalStatus === "AWAITING_PORTAL_CONFIRMATION" || portalStatus === "NEEDS_USER_INPUT") {
        note.textContent = "The report is saved locally. Review the open portal window; submission has not been confirmed.";
      } else if (portalStatus === "CANCELLED") {
        note.textContent = "You cancelled before approving portal submission. The report remains saved locally.";
      } else if (portalStatus === "FAILED") {
        note.textContent = "The report is saved in this browser, but a government portal filing was not confirmed.";
      } else if (portalStatus === "PENDING") {
        note.textContent = "This report is saved in this browser and portal filing is still in progress.";
      } else if (hasLegacySimulation) {
        note.textContent = "This older report has a prototype-only reference. It was not filed with a government portal.";
      } else {
        note.textContent = "Sample data only — this status is not connected to a live service.";
      }
      const details = document.createElement("div");
      details.className = "tracking-details-grid";
      addDetail(details, "Category", report.category);
      addDetail(details, "Description", report.description);
      addDetail(details, "Confirmed area", report.location && report.location.address);
      addDetail(details, "Language", report.language);
      addDetail(details, "Current status", report.status);
      addDetail(details, "Official Government Reference ID", report.gov_reference_id || (hasLegacySimulation ? "Prototype only: " + report.officialPortalReferenceId : "Not received"));
      addDetail(details, "Submitted", formatDate(report.timestamp));
      const slaInfo = window.OoruVoiceReports.getReportSlaInfo(report);
      addBadgeDetail(details, "Severity", slaInfo.severity, "severity-badge severity-" + slaInfo.severity.toLowerCase());
      addDetail(details, "SLA target window", slaInfo.label + " (target " + slaInfo.hours + " hrs)", slaInfo.isOverdue ? "sla-window is-overdue" : (slaInfo.isResolved ? "sla-window is-resolved" : "sla-window"));
      if (slaInfo.dueAt) addDetail(details, "SLA target time", formatDate(slaInfo.dueAt));

      let photoEvidenceCard = null;
      if (report.photoEvidence && report.photoEvidence.filename) {
        photoEvidenceCard = document.createElement("figure");
        photoEvidenceCard.className = "tracking-photo-evidence";
        if (report.photoEvidence.dataUrl) {
          const thumbnail = document.createElement("img");
          thumbnail.src = report.photoEvidence.dataUrl;
          thumbnail.alt = "Photo evidence attached to report " + report.id;
          thumbnail.loading = "lazy";
          photoEvidenceCard.appendChild(thumbnail);
        }
        const photoCaption = document.createElement("figcaption");
        photoCaption.textContent = report.photoEvidence.dataUrl
          ? "Photo evidence: " + report.photoEvidence.filename
          : "Photo filename recorded (image was too large to keep as a thumbnail): " + report.photoEvidence.filename;
        photoEvidenceCard.appendChild(photoCaption);
      }

      const entries = Array.isArray(report.statusHistory) && report.statusHistory.length
        ? report.statusHistory
        : [{ timestamp: report.timestamp, status: report.status }];
      const normalizedStatus = String(report.status || "").toLowerCase();
      const officialState = String(report.officialPortalStatus || "").toUpperCase();
      const hasBackendPortalState = [
        "PENDING", "FILED_ON_GOV_PORTAL", "SUBMITTED_TO_GOV_PORTAL",
        "AWAITING_USER_PERMISSION", "AWAITING_VERIFICATION",
        "AWAITING_MANUAL_VERIFICATION", "AWAITING_PORTAL_CONFIRMATION",
        "NEEDS_USER_INPUT", "CANCELLED", "FAILED"
      ].includes(officialState);
      const isGovernmentFiled = officialState === "FILED_ON_GOV_PORTAL"
        || officialState === "SUBMITTED_TO_GOV_PORTAL"
        || hasGovernmentReference;
      const isAwaitingVerification = officialState === "AWAITING_VERIFICATION"
        || officialState === "AWAITING_MANUAL_VERIFICATION";
      const isAwaitingPermission = officialState === "AWAITING_USER_PERMISSION";
      const isCancelled = officialState === "CANCELLED";
      const isPortalPending = officialState === "PENDING";
      const isPortalFailed = officialState === "FAILED";
      const isResolved = normalizedStatus.includes("resolved") || normalizedStatus.includes("closed");
      const isInProgress = normalizedStatus.includes("progress") || isResolved;
      const isUnderReview = normalizedStatus.includes("review") || normalizedStatus.includes("verified") || normalizedStatus.includes("routed");
      const isLegacyPrototype = !hasBackendPortalState && (hasLegacySimulation || normalizedStatus.includes("forwarded to official civic portal"));
      let stages;
      let currentStage;
      let stageTimes;
      if (hasBackendPortalState) {
        let portalStageTitle = "Portal filing not confirmed";
        let portalStageDetail = "The report is saved locally, but no official portal filing was confirmed.";
        if (officialState === "SUBMITTED_TO_GOV_PORTAL") {
          portalStageTitle = "Submitted to Official Government Portal";
          portalStageDetail = "The backend returned this government reference: " + (report.gov_reference_id || "reference not provided");
        } else if (officialState === "FILED_ON_GOV_PORTAL" || hasGovernmentReference) {
          portalStageTitle = "Filed on Official Government Portal";
          portalStageDetail = "The backend returned this government reference: " + (report.gov_reference_id || "reference not provided");
        } else if (isAwaitingPermission) {
          portalStageTitle = "Awaiting user permission";
          portalStageDetail = "The details are prepared, but the portal will not be submitted until the user approves.";
        } else if (isAwaitingVerification) {
          portalStageTitle = "Awaiting OTP/CAPTCHA verification";
          portalStageDetail = "A citizen must complete the portal verification before filing can finish.";
        } else if (officialState === "AWAITING_PORTAL_CONFIRMATION" || officialState === "NEEDS_USER_INPUT") {
          portalStageTitle = "Portal status needs review";
          portalStageDetail = "Check the open portal window before continuing.";
        } else if (isCancelled) {
          portalStageTitle = "Not submitted - saved locally";
          portalStageDetail = "The user cancelled before approving portal submission.";
        } else if (isPortalPending) {
          portalStageTitle = "Portal filing in progress";
          portalStageDetail = "The backend is working on the official portal filing.";
        } else if (isPortalFailed) {
          portalStageDetail = "Use the copied report details or open the portal to continue manually.";
        }
        stages = [
          { title: "Saved in OoruVoice", detail: "Report stored in this browser." },
          { title: portalStageTitle, detail: portalStageDetail },
          { title: "Under Review", detail: "Later review updates are not connected yet." },
          { title: "In Progress / Resolved", detail: "Later service updates are not connected yet." }
        ];
        currentStage = isUnderReview ? 2 : (isInProgress ? 3 : 1);
        stageTimes = [report.timestamp, report.officialPortalSubmittedAt || report.officialPortalFiledAt || "", "", ""];
      } else if (isLegacyPrototype) {
        stages = [
          { title: "Filed", detail: "Report submitted and logged in the browser." },
          { title: "Prototype relay simulation", detail: "A simulated reference was created locally; this was not a government filing." },
          { title: "Under Review (Sample)", detail: "Example stage only; no live review update is connected." },
          { title: "In Progress / Resolved (Sample)", detail: "Example stage only; no live service update is connected." }
        ];
        currentStage = isInProgress ? 3 : (isUnderReview ? 2 : 1);
        stageTimes = [report.timestamp, report.officialPortalRelay && report.officialPortalRelay.createdAt || "", "", ""];
      } else {
        stages = [
          { title: "Filed (Sample)", detail: "Example report submitted and logged." },
          { title: "Under Review (Sample)", detail: "Example stage only; no live review update is connected." },
          { title: "In Progress / Resolved (Sample)", detail: "Example stage only; no live service update is connected." }
        ];
        currentStage = isInProgress ? 2 : (isUnderReview ? 1 : 0);
        stageTimes = [report.timestamp, "", ""];
      }
      entries.forEach(function (entry) {
        const status = String(entry.status || "").toLowerCase();
        if (hasBackendPortalState && (status.includes("official government portal") || status.includes("awaiting otp") || status.includes("awaiting manual") || status.includes("portal filing") || status.includes("portal status") || status.includes("awaiting your permission") || status.includes("cancelled") || status.includes("not submitted"))) {
          stageTimes[1] = entry.timestamp;
        } else if (status.includes("review") || status.includes("verified") || status.includes("routed")) {
          stageTimes[hasBackendPortalState || isLegacyPrototype ? 2 : 1] = entry.timestamp;
        } else if (status.includes("progress") || status.includes("resolved") || status.includes("closed")) {
          stageTimes[stages.length - 1] = entry.timestamp;
        }
      });
      const timelineTitle = document.createElement("h3");
      timelineTitle.className = "history-title";
      timelineTitle.textContent = hasBackendPortalState ? "Status Timeline" : "Status Timeline (Sample Data)";
      const timeline = document.createElement("ol");
      timeline.className = "status-timeline";
      stages.forEach(function (stage, index) {
        const item = document.createElement("li");
        item.className = index < currentStage ? "is-complete" : (index === currentStage ? "is-current" : "is-upcoming");
        if (index === currentStage) item.setAttribute("aria-current", "step");
        const copy = document.createElement("div");
        const statusText = document.createElement("strong");
        statusText.textContent = stage.title;
        const description = document.createElement("span");
        description.textContent = stage.detail;
        copy.append(statusText, description);
        const timeText = document.createElement("time");
        timeText.textContent = stageTimes[index] ? formatDate(stageTimes[index]) : (index <= currentStage ? (hasBackendPortalState ? "Recorded in this browser" : "Sample stage recorded") : (hasBackendPortalState ? "Not reached yet" : "Not reached in sample data"));
        if (stageTimes[index]) timeText.dateTime = stageTimes[index];
        item.append(copy, timeText);
        timeline.appendChild(item);
      });

      result.append(heading, note, details);
      if (photoEvidenceCard) result.appendChild(photoEvidenceCard);
      result.append(timelineTitle, timeline);
      result.hidden = false;
      result.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
    if (requestedReportId) window.setTimeout(function () {
      trackingForm.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    }, 0);
  });
})();
