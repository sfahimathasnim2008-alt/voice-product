from pydantic import BaseModel, Field


class ReportCreate(BaseModel):
    language: str = Field(..., min_length=2, max_length=32)
    description: str = Field(..., min_length=3, max_length=2000)
    category: str = Field(default="other", min_length=2, max_length=64)
    location_text: str = Field(..., min_length=2, max_length=255)
    latitude: float | None = None
    longitude: float | None = None
    location_confirmed: bool = False


class ReportResponse(ReportCreate):
    id: str
    status: str
