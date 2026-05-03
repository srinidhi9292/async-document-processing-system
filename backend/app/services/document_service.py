import json
import logging
from typing import Optional, List, Tuple

from fastapi import HTTPException
from sqlalchemy import or_, desc, asc
from sqlalchemy.orm import Session, joinedload

from app.models.document import Document, ExtractedStatus
from app.models.job import ProcessingJob, JobStatus
from app.schemas.schemas import ReviewUpdateRequest

logger = logging.getLogger(__name__)

SORTABLE_FIELDS = {
    "upload_timestamp": Document.upload_timestamp,
    "original_filename": Document.original_filename,
    "extracted_status": Document.extracted_status,
    "file_size": Document.file_size,
}


class DocumentService:
    def __init__(self, db: Session):
        self.db = db

    def get_documents(
        self,
        page: int = 1,
        page_size: int = 20,
        search: Optional[str] = None,
        status_filter: Optional[str] = None,
        sort_by: str = "upload_timestamp",
        sort_order: str = "desc",
    ) -> Tuple[List[Document], int]:
        query = self.db.query(Document).options(joinedload(Document.jobs))

        # Search by filename
        if search:
            query = query.filter(Document.original_filename.ilike(f"%{search}%"))

        # Filter by job status – join to latest job
        if status_filter:
            query = (
                query
                .join(ProcessingJob, ProcessingJob.document_id == Document.id)
                .filter(ProcessingJob.status == status_filter.upper())
            )

        # Sorting
        sort_col = SORTABLE_FIELDS.get(sort_by, Document.upload_timestamp)
        if sort_order == "asc":
            query = query.order_by(asc(sort_col))
        else:
            query = query.order_by(desc(sort_col))

        total = query.count()
        offset = (page - 1) * page_size
        docs = query.offset(offset).limit(page_size).all()
        return docs, total

    def get_document(self, document_id: str) -> Document:
        doc = (
            self.db.query(Document)
            .options(joinedload(Document.jobs))
            .filter(Document.id == document_id)
            .first()
        )
        if not doc:
            raise HTTPException(status_code=404, detail=f"Document {document_id} not found")
        return doc

    def update_review(self, document_id: str, update: ReviewUpdateRequest) -> Document:
        doc = self.get_document(document_id)
        if doc.is_finalized:
            raise HTTPException(status_code=400, detail="Cannot edit a finalized document")

        if update.title is not None:
            doc.title = update.title
        if update.category is not None:
            doc.category = update.category
        if update.summary is not None:
            doc.summary = update.summary
        if update.keywords is not None:
            doc.keywords = update.keywords

        self.db.commit()
        self.db.refresh(doc)
        return doc

    def finalize_document(self, document_id: str) -> Document:
        doc = self.get_document(document_id)
        if doc.is_finalized:
            raise HTTPException(status_code=400, detail="Document is already finalized")

        # Must have a completed job
        latest_job = self._latest_job(doc)
        if not latest_job or latest_job.status not in (JobStatus.COMPLETED,):
            raise HTTPException(
                status_code=400,
                detail="Document must be fully processed before finalization",
            )

        doc.is_finalized = True
        if latest_job:
            latest_job.status = JobStatus.FINALIZED
        self.db.commit()
        self.db.refresh(doc)
        return doc

    def retry_job(self, job_id: str) -> ProcessingJob:
        from app.workers.document_processor import process_document as proc_task

        job = self.db.query(ProcessingJob).filter(ProcessingJob.id == job_id).first()
        if not job:
            raise HTTPException(status_code=404, detail=f"Job {job_id} not found")
        if job.status not in (JobStatus.FAILED,):
            raise HTTPException(
                status_code=400, detail="Only FAILED jobs can be retried"
            )

        doc = self.db.query(Document).filter(Document.id == job.document_id).first()

        # Reset job state
        job.status = JobStatus.QUEUED
        job.progress_percentage = 0.0
        job.current_stage = "queued"
        job.error_message = None
        doc.extracted_status = ExtractedStatus.pending
        self.db.commit()

        import os
        from app.core.config import settings
        file_path = str(os.path.join(settings.UPLOAD_DIR, doc.stored_filename))

        task = proc_task.apply_async(
            args=[job.id, doc.id, file_path, doc.original_filename],
            queue="document_processing",
        )
        job.celery_task_id = task.id
        self.db.commit()
        self.db.refresh(job)
        return job

    def _latest_job(self, doc: Document) -> Optional[ProcessingJob]:
        if not doc.jobs:
            return None
        return sorted(doc.jobs, key=lambda j: j.created_at, reverse=True)[0]
