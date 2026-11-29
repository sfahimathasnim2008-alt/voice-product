# OoruVoice

OoruVoice is a multilingual civic issue reporting platform for Chennai (Tamil, English, Hindi). The backend uses FastAPI and PostgreSQL. AI classification and transcription return suggestions that people must review; related reports remain pending explicit human review.

## Run the complete app with Docker Compose

Docker Compose starts PostgreSQL, the FastAPI backend, and the static OoruVoice frontend. A local `.env` file and optional AI keys are not required:

```sh
docker compose up --build
```

Open `http://localhost:5500` for the app. The backend is available at `http://localhost:8000`. PostgreSQL initializes from `database/schema.sql`; the repository currently has no `database/seed.sql`.
To customize the Compose defaults, copy `.env.example` to `.env`. OpenAI, Groq, and Gemini keys are optional; server transcription responds with a clear key-not-set message when no provider key is configured, while classification keeps its local fallback.

## Backend setup

```sh
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

From the repository root, run `uvicorn backend.app.main:app --reload`. Initialize PostgreSQL by applying `database/schema.sql`.

To replace the local database contents with six labeled Chennai demo reports and their status histories, run this from the repository root:

```sh
psql -d ooruvoice -f database/reset_and_seed.sql
```

Install dependencies and run the automated API suite from the repository root. Tests cover health, AI suggestions, categories, report lifecycle and validation errors, group review edge cases, dashboard data, CORS preflight for the configured local origins, and transcription without a key. Database fixtures remove records they create and verify the six `RPT-DEMO-*` seed reports remain:

```sh
python -m pip install -r backend/requirements.txt
python -m pytest backend/tests/test_api.py
```

Environment variables (in `backend/.env`):

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string; defaults to local `ooruvoice`. |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins. |
| `OPENAI_API_KEY` | Optional OpenAI classifier and Whisper transcription key. |
| `GEMINI_API_KEY` | Optional Gemini classifier key (used when OpenAI key is absent). |
| `GROQ_API_KEY` | Optional Whisper-compatible transcription key (used when OpenAI key is absent). |
| `OPENAI_CLASSIFIER_MODEL` | Optional OpenAI model override; defaults to `gpt-4o-mini`. |

## API endpoints

Base URL: `http://localhost:8000`.

### Health

```sh
curl http://localhost:8000/
curl http://localhost:8000/health
curl http://localhost:8000/api/categories
```

### Reports

```sh
curl -X POST http://localhost:8000/api/reports -H 'Content-Type: application/json' -d '{"language":"ta","description":"Large pothole near Anna Nagar bus stop","category":"pothole","location_text":"Anna Nagar bus stop","location_confirmed":true}'
curl 'http://localhost:8000/api/reports?category=water_leakage&status=submitted&language=ta&search=street'
curl http://localhost:8000/api/reports/RPT-XXXXXXXX
curl -X POST http://localhost:8000/api/reports/RPT-XXXXXXXX/status -H 'Content-Type: application/json' -d '{"status":"under_review","note":"Assigned for inspection","updated_by":"reviewer"}'
```

Filters are optional. Valid statuses: `submitted`, `under_review`, `noted`, `resolved`, `closed`.
Use `GET /api/categories` to populate category selectors with database values. `POST /api/reports` requires `location_confirmed: true`; blank descriptions or location text and unconfirmed locations are rejected with HTTP 400. Unknown report IDs return 404, and invalid status updates return 400.

### AI suggestions

```sh
curl -X POST http://localhost:8000/api/ai/classify -H 'Content-Type: application/json' -d '{"text":"Water is leaking from a pipe near Marina Road","language":"en"}'
curl -X POST http://localhost:8000/api/ai/transcribe -F 'file=@recording.webm' -F 'language=ta'
```

Both AI endpoints require user confirmation before submission. Without a server transcription key, `/api/ai/transcribe` returns HTTP 501; use browser Web Speech API directly.

### Dashboard

```sh
curl http://localhost:8000/api/dashboard/summary
```

### Groups

```sh
curl http://localhost:8000/api/groups/suggestions
curl -X POST http://localhost:8000/api/groups/review -H 'Content-Type: application/json' -d '{"title":"Water leak near Marina Road","category":"water_leakage","report_ids":["RPT-AAAA1111","RPT-BBBB2222"],"decision":"approved","reviewed_by":"reviewer"}'
curl http://localhost:8000/api/groups
```

Group suggestions do not merge reports. A reviewer explicitly approves or rejects them. Dashboard counts and status history reflect PostgreSQL rows.
