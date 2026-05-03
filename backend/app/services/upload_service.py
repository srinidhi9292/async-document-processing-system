import os
import uuid
import logging
from pathlib import Path
from typing import List, Tuple

from fastapi import UploadFile, HTTPException
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.document import Document, ExtractedStatus
from app.models.job import ProcessingJob, JobStatus
from app.workers.document_processor import process_document

logger = logging.getLogger(__name__)


class UploadService:
    def __init__(self, db: Session):
        self.db = db
        self.upload_dir = Path(settings.UPLOAD_DIR)
        self.upload_dir.mkdir(parents=True, exist_ok=True)

    def _validate_file(self, file: UploadFile) -> None:
        if not file.filename:
            raise HTTPException(status_code=400, detail="Filename is missing")
        ext = Path(file.filename).suffix.lower()
        if ext not in settings.ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=400,
                detail=f"File type '{ext}' not allowed. Allowed: {settings.ALLOWED_EXTENSIONS}",
            )

    def _save_file(self, file: UploadFile) -> Tuple[str, str, int]:
        """Save uploaded file to disk, return (stored_name, full_path, size)."""
        ext = Path(file.filename).suffix.lower()
        stored_name = f"{uuid.uuid4()}{ext}"
        file_path = self.upload_dir / stored_name

        content = file.file.read()
        file_size = len(content)

        if file_size > settings.MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail=f"File size {file_size} exceeds max allowed {settings.MAX_FILE_SIZE}",
            )

        with open(file_path, "wb") as f:
            f.write(content)

        return stored_name, str(file_path), file_size

    def process_uploads(self, files: List[UploadFile]) -> Tuple[List[Document], List[dict]]:
        """Process a batch of uploaded files; return (successes, errors)."""
        documents = []
        errors = []

        for file in files:
            try:
                self._validate_file(file)
                stored_name, file_path, file_size = self._save_file(file)
                ext = Path(file.filename).suffix.lower()

                # Create Document record
                doc = Document(
                    id=str(uuid.uuid4()),
                    original_filename=file.filename,
                    stored_filename=stored_name,
                    file_type=ext,
                    file_size=file_size,
                    extracted_status=ExtractedStatus.pending,
                    is_finalized=False,
                )
                self.db.add(doc)
                self.db.flush()  # Get ID before creating job

                # Create Job record
                job = ProcessingJob(
                    id=str(uuid.uuid4()),
                    document_id=doc.id,
                    status=JobStatus.QUEUED,
                    progress_percentage=0.0,
                    current_stage="queued",
                )
                self.db.add(job)
                self.db.flush()

                # Dispatch Celery task
                task = process_document.apply_async(
                    args=[job.id, doc.id, file_path, file.filename],
                    queue="document_processing",
                )
                job.celery_task_id = task.id
                self.db.commit()
                self.db.refresh(doc)
                documents.append(doc)
                logger.info("Dispatched job %s for document %s", job.id, doc.id)

            except HTTPException as exc:
                errors.append({"filename": file.filename or "unknown", "error": exc.detail})
            except Exception as exc:
                logger.exception("Unexpected error processing file %s", file.filename)
                errors.append({"filename": file.filename or "unknown", "error": str(exc)})

        return documents, errors
