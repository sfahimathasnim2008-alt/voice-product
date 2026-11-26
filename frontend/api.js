const API_BASE_URL = "http://127.0.0.1:8000";

export async function classifyComplaint(text, language = "en") {
  const res = await fetch(`${API_BASE_URL}/api/ai/classify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, language }),
  });
  return await res.json();
}

export async function submitReport(reportData) {
  const res = await fetch(`${API_BASE_URL}/api/reports`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(reportData),
  });
  return await res.json();
}

export async function listReports() {
  const res = await fetch(`${API_BASE_URL}/api/reports`);
  return await res.json();
}

export async function getReport(reportId) {
  const res = await fetch(`${API_BASE_URL}/api/reports/${reportId}`);
  return await res.json();
}

export async function addStatusUpdate(reportId, statusPayload) {
  const res = await fetch(`${API_BASE_URL}/api/reports/${reportId}/status`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(statusPayload),
  });
  return await res.json();
}

export async function loadDashboardSummary() {
  const res = await fetch(`${API_BASE_URL}/api/dashboard/summary`);
  return await res.json();
}

export async function loadGroupSuggestions() {
  const res = await fetch(`${API_BASE_URL}/api/groups/suggestions`);
  return await res.json();
}
