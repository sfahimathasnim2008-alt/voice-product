from pydantic import BaseModel, Field


class ReportCreate(BaseModel):
    language: str = Field(..., min_length=2, max_length=32)
    description: str = Field(..., min_length=3, max_length=2000)
    category: str = Field(default="other", min_length=2, max_length=64)
    location_text: str = Field(..., min_length=2, max_length=255)
    latitude: float | None = None
    longitude: float | None = None
    location_confirmed: bool = False


class CategoryResponse(BaseModel):
    id: int
    slug: str
    name: str
    description: str | None = None


class StatusUpdateCreate(BaseModel):
    status: str = Field(..., min_length=2, max_length=32)
    note: str | None = Field(default=None, max_length=500)
    updated_by: str = Field(default="reviewer", min_length=2, max_length=64)


class StatusUpdateItem(BaseModel):
    id: int
    status: str
    note: str | None = None
    updated_by: str
    updated_at: str


class ReportResponse(ReportCreate):
    id: str
    status: str
    status_history: list[StatusUpdateItem] = []


class ClassifyRequest(BaseModel):
    text: str = Field(..., min_length=2, max_length=2000)
    language: str = Field(default="en", min_length=2, max_length=32)


class ClassifyResponse(BaseModel):
    suggested_category: str
    suggested_description: str
    location_clue: str | None = None
    confidence: str
    needs_user_confirmation: bool = True


class CategoryCount(BaseModel):
    category: str
    count: int


class DashboardSummaryResponse(BaseModel):
    total_reports: int
    by_category: list[CategoryCount]
    by_status: dict[str, int]
    recent_reports: list[ReportResponse]


class SuggestedGroup(BaseModel):
    suggested_title: str
    category: str
    location_overlap: str | None = None
    similarity_reason: str
    review_status: str = "suggested"
    report_ids: list[str]
    reports: list[ReportResponse]


class GroupSuggestionsResponse(BaseModel):
    total_suggestions: int
    suggestions: list[SuggestedGroup]


class GroupReviewRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    category: str = Field(default="other", min_length=2, max_length=64)
    report_ids: list[str] = Field(..., min_length=2)
    decision: str = Field(..., description="approved or rejected")
    reviewed_by: str = Field(default="reviewer", min_length=2, max_length=64)


class GroupReviewResponse(BaseModel):
    group_id: int
    title: str
    category: str
    review_status: str
    reviewed_by: str
    linked_report_ids: list[str]


class ReviewedGroup(BaseModel):
    group_id: int
    title: str
    category: str
    review_status: str
    linked_report_ids: list[str]
