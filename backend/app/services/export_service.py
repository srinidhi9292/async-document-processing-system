import io
import json
import csv
import logging
from datetime import datetime, timezone

from fastapi import HTTPException
from fastapi.responses import JSONResponse, StreamingResponse
from sqlalchemy.orm import Session

from app.models.document import Document
from app.models.job import JobStatus
from app.services.document_service import DocumentService

logger = logging.getLogger(__name__)


class ExportService:
    def __init__(self, db: Session):
        self.db = db
        self.doc_service = DocumentService(db)

    def _get_finalized_doc(self, document_id: str) -> Document:
        doc = self.doc_service.get_document(document_id)
        if not doc.is_finalized:
            raise HTTPException(status_code=400, detail="Document must be finalized before export")
        return doc

    def _build_export_dict(self, doc: Document) -> dict:
        latest_job = None
        if doc.jobs:
            latest_job = sorted(doc.jobs, key=lambda j: j.created_at, reverse=True)[0]

        keywords = []
        if doc.keywords:
            try:
                keywords = json.loads(doc.keywords)
            except Exception:
                keywords = [k.strip() for k in doc.keywords.split(",") if k.strip()]

        return {
            "id": doc.id,
            "original_filename": doc.original_filename,
            "file_type": doc.file_type,
            "file_size_bytes": doc.file_size,
            "upload_timestamp": doc.upload_timestamp.isoformat() if doc.upload_timestamp else None,
            "title": doc.title,
            "category": doc.category,
            "summary": doc.summary,
            "keywords": keywords,
            "extracted_status": doc.extracted_status,
            "is_finalized": doc.is_finalized,
            "job_id": latest_job.id if latest_job else None,
            "job_status": latest_job.status if latest_job else None,
            "exported_at": datetime.now(timezone.utc).isoformat(),
        }

    def export_json(self, document_id: str) -> JSONResponse:
        doc = self._get_finalized_doc(document_id)
        data = self._build_export_dict(doc)
        return JSONResponse(
            content=data,
            headers={
                "Content-Disposition": f"attachment; filename={doc.original_filename}.export.json"
            },
        )

    def export_csv(self, document_id: str) -> StreamingResponse:
        doc = self._get_finalized_doc(document_id)
        data = self._build_export_dict(doc)

        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(data.keys())
        writer.writerow([
            str(v) if not isinstance(v, list) else json.dumps(v)
            for v in data.values()
        ])
        output.seek(0)

        return StreamingResponse(
            iter([output.getvalue()]),
            media_type="text/csv",
            headers={
                "Content-Disposition": f"attachment; filename={doc.original_filename}.export.csv"
            },
        )
