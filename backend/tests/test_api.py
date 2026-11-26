import uuid

import pytest
from fastapi.testclient import TestClient

from backend.app.db import get_connection
from backend.app.main import app


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def database_cleanup():
    report_ids: list[str] = []
    group_ids: list[int] = []
    location_marker = f"API-TEST-{uuid.uuid4().hex}"
    yield report_ids, group_ids, location_marker

    with get_connection() as conn:
        with conn.cursor() as cur:
            if group_ids:
                cur.execute("DELETE FROM issue_groups WHERE id = ANY(%s)", (group_ids,))
            if report_ids:
                cur.execute("DELETE FROM reports WHERE id = ANY(%s)", (report_ids,))
            cur.execute("DELETE FROM locations WHERE address_text LIKE %s", (f"{location_marker}%",))
        conn.commit()


def test_health_endpoints(client):
    assert client.get("/").status_code == 200
    assert client.get("/").json()["project"] == "OoruVoice"
    assert client.get("/health").json() == {"status": "ok"}


def test_ai_suggestions_and_transcription_without_key(client, monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GROQ_API_KEY", raising=False)

    classified = client.post(
        "/api/ai/classify",
        json={"text": "Water leaking from a pipe near Marina Road", "language": "en"},
    )
    assert classified.status_code == 200
    assert classified.json()["suggested_category"] == "water_leakage"
    assert classified.json()["needs_user_confirmation"] is True

    transcribed = client.post(
        "/api/ai/transcribe",
        files={"file": ("sample.wav", b"demo audio", "audio/wav")},
    )
    assert transcribed.status_code == 501


def test_report_dashboard_and_group_lifecycle(client, database_cleanup):
    report_ids, group_ids, marker = database_cleanup
    first_payload = {
        "language": "en",
        "description": f"TEST: Water pipe leakage near Anna Nagar bus stop {marker}",
        "category": "water_leakage",
        "location_text": f"{marker} Anna Nagar bus stop, Chennai",
        "location_confirmed": True,
    }
    second_payload = {
        **first_payload,
        "language": "ta",
        "description": f"TEST: Water leaking near Anna Nagar bus stop {marker}",
    }

    first = client.post("/api/reports", json=first_payload)
    assert first.status_code == 201, first.text
    first_id = first.json()["id"]
    report_ids.append(first_id)

    second = client.post("/api/reports", json=second_payload)
    assert second.status_code == 201, second.text
    second_id = second.json()["id"]
    report_ids.append(second_id)

    filtered = client.get(
        "/api/reports",
        params={"category": "water_leakage", "language": "en", "search": marker},
    )
    assert filtered.status_code == 200
    assert [report["id"] for report in filtered.json()] == [first_id]

    detail = client.get(f"/api/reports/{first_id}")
    assert detail.status_code == 200
    assert detail.json()["status_history"][0]["status"] == "submitted"

    updated = client.post(
        f"/api/reports/{first_id}/status",
        json={"status": "under_review", "note": "TEST: inspection assigned", "updated_by": "pytest"},
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "under_review"
    assert updated.json()["status_history"][-1]["note"] == "TEST: inspection assigned"

    dashboard = client.get("/api/dashboard/summary")
    assert dashboard.status_code == 200
    assert dashboard.json()["total_reports"] >= 2
    assert any(item["category"] == "water_leakage" for item in dashboard.json()["by_category"])

    suggestions = client.get("/api/groups/suggestions")
    assert suggestions.status_code == 200
    assert any(set(suggestion["report_ids"]) >= {first_id, second_id} for suggestion in suggestions.json()["suggestions"])

    reviewed = client.post(
        "/api/groups/review",
        json={
            "title": f"TEST: Related Anna Nagar water leaks {marker}",
            "category": "water_leakage",
            "report_ids": [first_id, second_id],
            "decision": "approved",
            "reviewed_by": "pytest",
        },
    )
    assert reviewed.status_code == 201, reviewed.text
    group_ids.append(reviewed.json()["group_id"])
    assert reviewed.json()["linked_report_ids"] == [first_id, second_id]

    groups = client.get("/api/groups")
    assert groups.status_code == 200
    assert any(group["group_id"] == reviewed.json()["group_id"] for group in groups.json())
