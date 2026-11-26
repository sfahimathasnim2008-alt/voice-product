/* Community dashboard built from clearly labeled sample reports and browser drafts. */
(function () {
  "use strict";

  const CHENNAI_START = [13.0827, 80.2707];
  const CATEGORIES = [
    "Pothole / Road damage",
    "Garbage accumulation",
    "Water leakage",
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
    const allReports = window.OoruVoiceReports.getAllReports();

    document.getElementById("total-count").textContent = String(allReports.length);
    document.getElementById("open-count").textContent = String(allReports.filter(isOpen).length);
    const groups = findRelatedGroups(allReports);
    document.getElementById("related-count").textContent = String(groups.length);

    CATEGORIES.forEach(function (category) {
      const option = document.createElement("option");
      option.value = category;
      option.textContent = category;
      categoryFilter.appendChild(option);
    });

    Array.from(new Set(allReports.map(function (report) { return report.status || "Status not recorded"; })))
      .sort()
      .forEach(function (status) {
        const option = document.createElement("option");
        option.value = status;
        option.textContent = status;
        statusFilter.appendChild(option);
      });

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
        reports.forEach(addMapPin);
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
      addFact(facts, "Confirmed area", report.location && report.location.address);
      addFact(facts, "Language", report.language);
      addFact(facts, "Reported", formatDate(report.timestamp));
      card.append(top, category, description, facts);
      return card;
    }

    function addFact(list, label, value) {
      const wrapper = document.createElement("div");
      const term = document.createElement("dt");
      term.textContent = label;
      const detail = document.createElement("dd");
      detail.textContent = value || "Not recorded";
      wrapper.append(term, detail);
      list.appendChild(wrapper);
    }

    function addMapPin(report) {
      const point = getCoordinates(report);
      if (!point || !map || !markerLayer) return;
      const marker = window.L.marker(point).addTo(markerLayer);
      const popup = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = (report.id || "Sample report") + " · " + (report.category || "Issue");
      const area = document.createElement("p");
      area.textContent = report.location && report.location.address || "Area not recorded";
      const status = document.createElement("span");
      status.textContent = report.status || "Status not recorded";
      popup.append(title, area, status);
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
    renderReports();
    renderRelatedGroups();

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
