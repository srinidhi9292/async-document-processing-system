import math
from typing import List, Optional

from fastapi import APIRouter, Depends, File, UploadFile, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.schemas import (
    UploadResponse,
    PaginatedDocuments,
    DocumentResponse,
    DocumentListItem,
    ReviewUpdateRequest,
    JobResponse,
)
from app.services.upload_service import UploadService
from app.services.document_service import DocumentService
from app.services.export_service import ExportService

router = APIRouter()


# ── Upload ─────────────────────────────────────────────────────────────────

@router.post("/upload", response_model=UploadResponse, status_code=202)
async def upload_documents(
    files: List[UploadFile] = File(...),
    db: Session = Depends(get_db),
):
    """Upload one or more documents and trigger async processing."""
    service = UploadService(db)
    docs, errors = service.process_uploads(files)
    return UploadResponse(
        uploaded=[DocumentResponse.model_validate(d) for d in docs],
        errors=errors,
    )


# ── Document List ──────────────────────────────────────────────────────────

@router.get("/documents", response_model=PaginatedDocuments)
async def list_documents(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    sort_by: str = Query("upload_timestamp"),
    sort_order: str = Query("desc"),
    db: Session = Depends(get_db),
):
    """List documents with pagination, search, filter, and sorting."""
    service = DocumentService(db)
    docs, total = service.get_documents(
        page=page,
        page_size=page_size,
        search=search,
        status_filter=status,
        sort_by=sort_by,
        sort_order=sort_order,
    )
    total_pages = math.ceil(total / page_size) if total > 0 else 1
    return PaginatedDocuments(
        items=[DocumentListItem.model_validate(d) for d in docs],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


# ── Document Detail ────────────────────────────────────────────────────────

@router.get("/documents/{document_id}", response_model=DocumentResponse)
async def get_document(document_id: str, db: Session = Depends(get_db)):
    """Get full document detail including extracted fields and jobs."""
    service = DocumentService(db)
    doc = service.get_document(document_id)
    return DocumentResponse.model_validate(doc)


# ── Review / Edit ─────────────────────────────────────────────────────────

@router.put("/documents/{document_id}/review", response_model=DocumentResponse)
async def update_review(
    document_id: str,
    update: ReviewUpdateRequest,
    db: Session = Depends(get_db),
):
    """Update the extracted fields of a document (review/edit)."""
    service = DocumentService(db)
    doc = service.update_review(document_id, update)
    return DocumentResponse.model_validate(doc)


# ── Finalize ───────────────────────────────────────────────────────────────

@router.post("/documents/{document_id}/finalize", response_model=DocumentResponse)
async def finalize_document(document_id: str, db: Session = Depends(get_db)):
    """Mark a document as finalized after review."""
    service = DocumentService(db)
    doc = service.finalize_document(document_id)
    return DocumentResponse.model_validate(doc)


# ── Retry Job ─────────────────────────────────────────────────────────────

@router.post("/jobs/{job_id}/retry", response_model=JobResponse)
async def retry_job(job_id: str, db: Session = Depends(get_db)):
    """Retry a failed processing job."""
    service = DocumentService(db)
    job = service.retry_job(job_id)
    return JobResponse.model_validate(job)


# ── Export ────────────────────────────────────────────────────────────────

@router.get("/export/json/{document_id}")
async def export_json(document_id: str, db: Session = Depends(get_db)):
    """Export finalized document as JSON."""
    service = ExportService(db)
    return service.export_json(document_id)


@router.get("/export/csv/{document_id}")
async def export_csv(document_id: str, db: Session = Depends(get_db)):
    """Export finalized document as CSV."""
    service = ExportService(db)
    return service.export_csv(document_id)
