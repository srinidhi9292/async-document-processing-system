from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field


# ── Job Schemas ────────────────────────────────────────────────────────────

class JobBase(BaseModel):
    status: str
    progress_percentage: float = 0.0
    current_stage: str = "queued"
    error_message: Optional[str] = None


class JobResponse(JobBase):
    id: str
    document_id: str
    celery_task_id: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ── Document Schemas ───────────────────────────────────────────────────────

class DocumentBase(BaseModel):
    original_filename: str
    file_type: str
    file_size: int


class DocumentResponse(DocumentBase):
    id: str
    stored_filename: str
    upload_timestamp: datetime
    parsed_text: Optional[str] = None
    title: Optional[str] = None
    category: Optional[str] = None
    summary: Optional[str] = None
    keywords: Optional[str] = None  # JSON string
    extracted_status: str
    is_finalized: bool
    jobs: List[JobResponse] = []

    model_config = {"from_attributes": True}


class DocumentListItem(BaseModel):
    id: str
    original_filename: str
    file_type: str
    file_size: int
    upload_timestamp: datetime
    extracted_status: str
    is_finalized: bool
    jobs: List[JobResponse] = []

    model_config = {"from_attributes": True}


class PaginatedDocuments(BaseModel):
    items: List[DocumentListItem]
    total: int
    page: int
    page_size: int
    total_pages: int


# ── Review / Edit Schema ───────────────────────────────────────────────────

class ReviewUpdateRequest(BaseModel):
    title: Optional[str] = None
    category: Optional[str] = None
    summary: Optional[str] = None
    keywords: Optional[str] = None  # JSON string


# ── Upload Response ────────────────────────────────────────────────────────

class UploadResponse(BaseModel):
    uploaded: List[DocumentResponse]
    errors: List[dict] = []


# ── Progress Event ────────────────────────────────────────────────────────

class ProgressEvent(BaseModel):
    job_id: str
    status: str
    current_stage: str
    progress_percentage: float
    timestamp: str
