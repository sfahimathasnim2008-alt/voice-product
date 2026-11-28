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
    let liveSummary = null;
    let backendSuggestionsLoaded = false;

    function filterReviewedGroups(items) {
      let savedReviews = [];
      try { savedReviews = JSON.parse(localStorage.getItem("ooruVoice.groupReviews") || "[]"); } catch (error) { savedReviews = []; }
      const reviewed = new Set(savedReviews.map(function (review) { return review && review.key; }).filter(Boolean));
      return items.filter(function (group) {
        const ids = group.report_ids || (group.reports || []).map(function (report) { return report.id; });
        return !reviewed.has(ids.slice().sort().join("|"));
      });
    }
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
      if (liveSummary) {
        document.getElementById("total-count").textContent = String(liveSummary.total_reports);
        const statuses = liveSummary.by_status || {};
        const closed = Object.keys(statuses).filter(function (status) {
          return status.toLowerCase() === "resolved" || status.toLowerCase() === "closed";
        }).reduce(function (sum, status) { return sum + Number(statuses[status] || 0); }, 0);
        document.getElementById("open-count").textContent = String(Math.max(0, Number(liveSummary.total_reports) - closed));
      } else {
        document.getElementById("total-count").textContent = String(allReports.length);
        document.getElementById("open-count").textContent = String(allReports.filter(isOpen).length);
      }
      if (!backendSuggestionsLoaded) groups = findRelatedGroups(allReports);
      document.getElementById("related-count").textContent = String(groups.length);
    }

    async function refreshLiveDashboard() {
      const api = window.OoruVoiceApi;
      if (!api || !api.request) return;
      const requests = await Promise.allSettled([
        api.request("/api/dashboard/summary"),
        api.request("/api/groups/suggestions")
      ]);
      if (requests[0].status === "fulfilled") {
        liveSummary = requests[0].value;
        const normalizer = window.OoruVoiceReports.normalizeBackendReport;
        allReports = (liveSummary.recent_reports || []).map(function (report) {
          return normalizer ? normalizer(report) : report;
        }).filter(Boolean);
      }
      if (requests[1].status === "fulfilled") {
        const normalizer = window.OoruVoiceReports.normalizeBackendReport;
        const suggestions = requests[1].value && requests[1].value.suggestions;
        if (Array.isArray(suggestions)) {
          backendSuggestionsLoaded = true;
          groups = filterReviewedGroups(suggestions.map(function (group) {
            const categoryLabels = {
              pothole: "Pothole / Road damage",
              garbage: "Garbage accumulation",
              water_leakage: "Water leakage",
              streetlight: "Electricity / Streetlight",
              drainage: "Blocked drainage",
              other: "Other"
            };
            return Object.assign({}, group, {
              category: categoryLabels[group.category] || normalizeCategory(group.category),
              reports: (group.reports || []).map(function (report) { return normalizer ? normalizer(report) : report; }).filter(Boolean)
            });
          }));
        }
      }
      refreshStatusOptions();
      updateSummaryCounts();
      renderReports();
      renderRelatedGroups();
    }

    let map = null;
    let markerLayer = null;
    if (window.L) {
      map = window.L.map("dashboard-map", { scrollWheelZoom: false }).setView(CHENNAI_START, 11);
      window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }).addTo(map);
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
      addFact(facts, "Language", report.language);
      addFact(facts, "Reported", formatDate(report.timestamp));
      addBadgeFact(facts, "Severity", severity, "severity-badge severity-" + severity.toLowerCase());
      addFact(facts, "SLA target window", sla.label + " (target " + sla.hours + " hrs)", sla.isOverdue ? "sla-window is-overdue" : (sla.isResolved ? "sla-window is-resolved" : "sla-window"));
      addFact(facts, "Community upvotes", String(upvotes));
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
        item.textContent = backendSuggestionsLoaded
          ? "No suggested report groups are available for review."
          : "No nearby, same-category sample reports currently meet the suggestion rule.";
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
        if ((group.report_ids && group.report_ids.length >= 2 || group.reports && group.reports.length >= 2)
          && window.OoruVoiceReports.reviewBackendGroup) {
          const actions = document.createElement("div");
          actions.className = "related-group-actions";
          ["approved", "rejected"].forEach(function (decision) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "button button-outline";
            button.textContent = decision === "approved" ? "Approve group" : "Reject group";
            button.addEventListener("click", async function () {
              button.disabled = true;
              try {
                await window.OoruVoiceReports.reviewBackendGroup(group, decision);
                await refreshLiveDashboard();
              } catch (error) {
                button.disabled = false;
                explanation.textContent = "The review could not be saved to the backend. Try again when the service is available.";
              }
            });
            actions.appendChild(button);
          });
          card.appendChild(actions);
        }
        relatedList.appendChild(card);
      });
    }

    categoryFilter.addEventListener("change", renderReports);
    statusFilter.addEventListener("change", renderReports);
    refreshStatusOptions();
    updateSummaryCounts();
    renderReports();
    renderRelatedGroups();
    refreshLiveDashboard();
    window.addEventListener("storage", function (event) {
      if (!event.key || event.key === "ooruVoice.sampleReports") {
        refreshDashboardData();
        refreshLiveDashboard();
      }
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
          related.push({ category: anchor.category, reports: nearby, report_ids: nearby.map(function (report) { return report.id; }) });
        }
      });
      return filterReviewedGroups(related);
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
