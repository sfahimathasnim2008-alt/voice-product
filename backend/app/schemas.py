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


class ClassifyRequest(BaseModel):
    text: str = Field(..., min_length=2, max_length=2000)
    language: str = Field(default="en", min_length=2, max_length=32)


class ClassifyResponse(BaseModel):
    suggested_category: str
    suggested_description: str
    location_clue: str | None = None
    confidence: str
    needs_user_confirmation: bool = True
