import time
import json
import random
import logging
import os
from datetime import datetime, timezone

import redis

from app.workers.celery_app import celery_app
from app.core.config import settings
from app.core.redis_client import get_progress_channel

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Helper: publish a progress event to Redis Pub/Sub
# ---------------------------------------------------------------------------

def _publish_progress(r: redis.Redis, job_id: str, status: str, stage: str, progress: int):
    channel = get_progress_channel(job_id)
    payload = json.dumps({
        "job_id": job_id,
        "status": status,
        "current_stage": stage,
        "progress_percentage": progress,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    })
    r.publish(channel, payload)
    logger.info("Published [%s] %s -> %s%%", job_id, stage, progress)


def _update_job(db_session, job_id: str, status: str, stage: str, progress: int, error: str = None):
    """Update processing_jobs row via raw SQLAlchemy session."""
    from sqlalchemy import text
    now = datetime.now(timezone.utc)
    if error:
        db_session.execute(
            text(
                "UPDATE processing_jobs SET status=:status, current_stage=:stage, "
                "progress_percentage=:pct, error_message=:err, updated_at=:now WHERE id=:jid"
            ),
            {"status": status, "stage": stage, "pct": progress, "err": error, "now": now, "jid": job_id},
        )
    else:
        db_session.execute(
            text(
                "UPDATE processing_jobs SET status=:status, current_stage=:stage, "
                "progress_percentage=:pct, updated_at=:now WHERE id=:jid"
            ),
            {"status": status, "stage": stage, "pct": progress, "now": now, "jid": job_id},
        )
    db_session.commit()


def _update_document_result(db_session, doc_id: str, result: dict):
    """Store extraction results back to documents row."""
    from sqlalchemy import text
    db_session.execute(
        text(
            "UPDATE documents SET parsed_text=:pt, title=:title, category=:cat, "
            "summary=:summary, keywords=:kw, extracted_status=:es WHERE id=:did"
        ),
        {
            "pt": result["parsed_text"],
            "title": result["title"],
            "cat": result["category"],
            "summary": result["summary"],
            "kw": json.dumps(result["keywords"]),
            "es": "completed",
            "did": doc_id,
        },
    )
    db_session.commit()


# ---------------------------------------------------------------------------
# Main Celery task
# ---------------------------------------------------------------------------

@celery_app.task(
    bind=True,
    name="app.workers.document_processor.process_document",
    max_retries=3,
    default_retry_delay=10,
)
def process_document(self, job_id: str, document_id: str, file_path: str, original_filename: str):
    """
    Multi-stage async document processing workflow.

    Stages (with progress %):
      1  – document_received         (5)
      2  – parsing_started           (20)
      3  – parsing_completed         (40)
      4  – extraction_started        (55)
      5  – extraction_completed      (75)
      6  – final_result_stored       (90)
      7  – job_completed             (100)
    """
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    # Each worker task opens its own DB session (no shared state)
    engine = create_engine(settings.DATABASE_URL, pool_pre_ping=True)
    Session = sessionmaker(bind=engine)
    session = Session()

    r = redis.Redis(host=settings.REDIS_HOST, port=settings.REDIS_PORT, db=0, decode_responses=True)

    try:
        # ── Stage 1 ──────────────────────────────────────────────────────
        _update_job(session, job_id, "PROCESSING", "document_received", 5)
        _publish_progress(r, job_id, "PROCESSING", "document_received", 5)
        time.sleep(random.uniform(0.5, 1.2))

        # ── Stage 2 ──────────────────────────────────────────────────────
        _update_job(session, job_id, "PROCESSING", "parsing_started", 20)
        _publish_progress(r, job_id, "PROCESSING", "parsing_started", 20)
        time.sleep(random.uniform(1.0, 2.0))

        # Simulate actual text parsing
        parsed_text = _simulate_parse(file_path, original_filename)

        # ── Stage 3 ──────────────────────────────────────────────────────
        _update_job(session, job_id, "PROCESSING", "parsing_completed", 40)
        _publish_progress(r, job_id, "PROCESSING", "parsing_completed", 40)
        time.sleep(random.uniform(0.5, 1.0))

        # ── Stage 4 ──────────────────────────────────────────────────────
        _update_job(session, job_id, "PROCESSING", "extraction_started", 55)
        _publish_progress(r, job_id, "PROCESSING", "extraction_started", 55)
        time.sleep(random.uniform(1.0, 2.5))

        # Simulate field extraction
        extracted = _simulate_extraction(parsed_text, original_filename)

        # ── Stage 5 ──────────────────────────────────────────────────────
        _update_job(session, job_id, "PROCESSING", "extraction_completed", 75)
        _publish_progress(r, job_id, "PROCESSING", "extraction_completed", 75)
        time.sleep(random.uniform(0.5, 1.0))

        # ── Stage 6 ──────────────────────────────────────────────────────
        _update_document_result(session, document_id, extracted)
        _update_job(session, job_id, "PROCESSING", "final_result_stored", 90)
        _publish_progress(r, job_id, "PROCESSING", "final_result_stored", 90)
        time.sleep(random.uniform(0.3, 0.8))

        # ── Stage 7 ──────────────────────────────────────────────────────
        _update_job(session, job_id, "COMPLETED", "job_completed", 100)
        _publish_progress(r, job_id, "COMPLETED", "job_completed", 100)
        logger.info("Job %s completed successfully", job_id)
        return {"status": "COMPLETED", "job_id": job_id}

    except Exception as exc:
        logger.exception("Job %s failed: %s", job_id, exc)
        try:
            _update_job(session, job_id, "FAILED", "job_failed", 0, str(exc))
            _publish_progress(r, job_id, "FAILED", "job_failed", 0)
        except Exception:
            pass
        raise self.retry(exc=exc)
    finally:
        session.close()
        r.close()


# ---------------------------------------------------------------------------
# Simulation helpers
# ---------------------------------------------------------------------------

def _simulate_parse(file_path: str, filename: str) -> str:
    """Return realistic mock parsed text from a file."""
    base_content = [
        f"Document: {filename}",
        "",
        "Executive Summary",
        "This document presents a comprehensive analysis of the subject matter "
        "with detailed findings and recommendations based on thorough research.",
        "",
        "Key Findings",
        "1. The primary objective has been successfully identified and documented.",
        "2. Analysis reveals significant opportunities for improvement.",
        "3. Stakeholder requirements have been carefully considered.",
        "4. Implementation risks have been assessed and mitigated.",
        "",
        "Methodology",
        "The analysis was conducted using industry-standard methodologies including "
        "quantitative analysis, qualitative assessments, and comparative benchmarking.",
        "",
        "Recommendations",
        "Based on the findings, we recommend a phased approach to implementation "
        "ensuring minimal disruption while maximizing value delivery.",
        "",
        "Conclusion",
        "This document provides a solid foundation for decision-making and "
        "subsequent action plans.",
    ]

    if os.path.exists(file_path):
        try:
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                real_text = f.read(2000)
            if real_text.strip():
                return real_text
        except Exception:
            pass

    return "\n".join(base_content)


CATEGORIES = [
    "Technical Report", "Business Analysis", "Research Paper",
    "Legal Document", "Financial Report", "Policy Document",
    "Project Proposal", "User Manual", "Contract", "Specification",
]

KEYWORD_POOL = [
    "analysis", "data", "process", "workflow", "automation", "integration",
    "scalability", "performance", "architecture", "infrastructure",
    "compliance", "security", "monitoring", "optimization", "deployment",
    "strategy", "management", "requirements", "implementation", "testing",
]


def _simulate_extraction(parsed_text: str, filename: str) -> dict:
    """Generate realistic structured fields from parsed text."""
    name_stem = os.path.splitext(filename)[0].replace("_", " ").replace("-", " ").title()
    category = random.choice(CATEGORIES)
    keywords = random.sample(KEYWORD_POOL, k=random.randint(4, 8))
    summary = (
        f"This document ({filename}) contains structured information classified as a {category}. "
        "It covers key topics including process optimization, workflow design, and implementation "
        "strategies. The content has been analyzed and relevant fields have been extracted for "
        "further review and finalization."
    )
    return {
        "parsed_text": parsed_text,
        "title": f"{name_stem} – {category}",
        "category": category,
        "summary": summary,
        "keywords": keywords,
    }
