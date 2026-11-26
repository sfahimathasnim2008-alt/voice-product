/* Review page: map pin, validation, and sample report storage. */
(function () {
  "use strict";

  const CHENNAI_START = [13.0827, 80.2707];
  const REPORTS_KEY = "ooruVoice.sampleReports";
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

  window.OoruVoiceReports = {
    getSampleReports: function () { return SAMPLE_REPORTS.slice(); },
    getStoredReports: getStoredReports,
    getAllReports: function () { return SAMPLE_REPORTS.concat(getStoredReports()); }
  };

  document.addEventListener("DOMContentLoaded", function () {
    if (!document.getElementById("review-form")) return;

    const form = document.getElementById("review-form");
    const description = document.getElementById("review-description");
    const category = document.getElementById("report-category");
    const address = document.getElementById("report-address");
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

      if (missingDescription) description.focus();
      else if (missingCategory) category.focus();
      else if (missingLocation) {
        if (!confirmedCoordinates) document.getElementById("report-map").scrollIntoView({ behavior: "smooth", block: "center" });
        else address.focus();
      }
      return !(missingDescription || missingCategory || missingLocation);
    }

    initializeMap();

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

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      submitError.hidden = true;
      if (!showFieldErrors()) return;

      const reports = getStoredReports();
      const selectedLanguage = window.OoruVoice ? window.OoruVoice.getSelectedLanguage() : null;
      const submittedAt = new Date().toISOString();
      const sampleReport = {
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

    function formatDate(value) {
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? "Time not recorded" : date.toLocaleString();
    }

    function addDetail(container, label, value) {
      const row = document.createElement("div");
      row.className = "tracking-detail";
      const heading = document.createElement("span");
      heading.textContent = label;
      const detail = document.createElement("strong");
      detail.textContent = value || "Not recorded";
      row.append(heading, detail);
      container.appendChild(row);
    }

    trackingForm.addEventListener("submit", function (event) {
      event.preventDefault();
      const requestedId = reportIdInput.value.trim().toUpperCase();
      const reports = window.OoruVoiceReports ? window.OoruVoiceReports.getAllReports() : [];
      const report = reports.find(function (item) {
        return item && typeof item.id === "string" && item.id.toUpperCase() === requestedId;
      });

      result.replaceChildren();
      result.hidden = true;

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
      note.textContent = "Sample data only — this status is not connected to a live service.";
      const details = document.createElement("div");
      details.className = "tracking-details-grid";
      addDetail(details, "Category", report.category);
      addDetail(details, "Description", report.description);
      addDetail(details, "Confirmed area", report.location && report.location.address);
      addDetail(details, "Language", report.language);
      addDetail(details, "Current status", report.status);
      addDetail(details, "Submitted", formatDate(report.timestamp));

      const historyTitle = document.createElement("h3");
      historyTitle.className = "history-title";
      historyTitle.textContent = "Status history (Sample Data)";
      const history = document.createElement("ol");
      history.className = "status-history";
      const entries = Array.isArray(report.statusHistory) && report.statusHistory.length
        ? report.statusHistory
        : [{ timestamp: report.timestamp, status: report.status }];
      entries.forEach(function (entry) {
        const item = document.createElement("li");
        const statusText = document.createElement("strong");
        statusText.textContent = entry.status || "Status not recorded";
        const timeText = document.createElement("time");
        timeText.textContent = formatDate(entry.timestamp);
        if (entry.timestamp) timeText.dateTime = entry.timestamp;
        item.append(statusText, timeText);
        history.appendChild(item);
      });

      result.append(heading, note, details, historyTitle, history);
      result.hidden = false;
      result.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
})();
