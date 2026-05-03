import redis
from app.core.config import settings

redis_client = redis.Redis(
    host=settings.REDIS_HOST,
    port=settings.REDIS_PORT,
    db=0,
    decode_responses=True,
)


def get_redis() -> redis.Redis:
    return redis_client


PROGRESS_CHANNEL_PREFIX = "job_progress:"


def get_progress_channel(job_id: str) -> str:
    return f"{PROGRESS_CHANNEL_PREFIX}{job_id}"
