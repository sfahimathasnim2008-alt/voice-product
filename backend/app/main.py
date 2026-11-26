import os
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.app.routes.ai import router as ai_router
from backend.app.routes.categories import router as categories_router
from backend.app.routes.dashboard import router as dashboard_router
from backend.app.routes.groups import router as groups_router
from backend.app.routes.reports import router as reports_router

load_dotenv()

app = FastAPI(title="OoruVoice Backend API", version="0.1.0")

allowed_origins_raw = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5500,http://127.0.0.1:5500",
)
allowed_origins = [
    origin.strip() for origin in allowed_origins_raw.split(",") if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(reports_router)
app.include_router(categories_router)
app.include_router(ai_router)
app.include_router(dashboard_router)
app.include_router(groups_router)


@app.get("/")
def read_root():
    return {
        "project": "OoruVoice",
        "message": "OoruVoice backend server is running.",
    }


@app.get("/health")
def health_check():
    return {"status": "ok"}
