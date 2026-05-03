import uuid
import enum
from datetime import datetime, timezone

from sqlalchemy import (
    Column, String, Integer, BigInteger, Boolean,
    DateTime, Text, Enum as SAEnum, ForeignKey, Index,
)
from sqlalchemy.orm import relationship

from app.core.database import Base


class ExtractedStatus(str, enum.Enum):
    pending = "pending"
    completed = "completed"
    failed = "failed"


class Document(Base):
    __tablename__ = "documents"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    original_filename = Column(String(512), nullable=False)
    stored_filename = Column(String(512), nullable=False, unique=True)
    file_type = Column(String(64), nullable=False)
    file_size = Column(BigInteger, nullable=False)
    upload_timestamp = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    # Extracted / processed fields
    parsed_text = Column(Text, nullable=True)
    title = Column(String(512), nullable=True)
    category = Column(String(128), nullable=True)
    summary = Column(Text, nullable=True)
    keywords = Column(Text, nullable=True)  # JSON array stored as string
    extracted_status = Column(
        SAEnum(ExtractedStatus), default=ExtractedStatus.pending, nullable=False
    )
    is_finalized = Column(Boolean, default=False, nullable=False)

    # Relationship
    jobs = relationship("ProcessingJob", back_populates="document", cascade="all, delete-orphan")

    __table_args__ = (
        Index("ix_documents_upload_timestamp", "upload_timestamp"),
        Index("ix_documents_original_filename", "original_filename"),
        Index("ix_documents_extracted_status", "extracted_status"),
    )

    def __repr__(self):
        return f"<Document id={self.id} filename={self.original_filename}>"
