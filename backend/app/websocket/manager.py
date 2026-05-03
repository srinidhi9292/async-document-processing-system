import asyncio
import json
import logging
from typing import Dict, Set

from fastapi import WebSocket, WebSocketDisconnect
import redis.asyncio as aioredis

from app.core.config import settings
from app.core.redis_client import get_progress_channel

logger = logging.getLogger(__name__)


class ConnectionManager:
    """Manages WebSocket connections per job_id."""

    def __init__(self):
        self._connections: Dict[str, Set[WebSocket]] = {}

    async def connect(self, job_id: str, websocket: WebSocket):
        await websocket.accept()
        self._connections.setdefault(job_id, set()).add(websocket)
        logger.info("WebSocket connected for job %s (total=%d)", job_id, len(self._connections[job_id]))

    def disconnect(self, job_id: str, websocket: WebSocket):
        connections = self._connections.get(job_id, set())
        connections.discard(websocket)
        if not connections:
            self._connections.pop(job_id, None)
        logger.info("WebSocket disconnected for job %s", job_id)

    async def broadcast(self, job_id: str, data: dict):
        connections = self._connections.get(job_id, set())
        dead = set()
        for ws in connections:
            try:
                await ws.send_json(data)
            except Exception:
                dead.add(ws)
        for ws in dead:
            self.disconnect(job_id, ws)

    def has_connections(self, job_id: str) -> bool:
        return bool(self._connections.get(job_id))


manager = ConnectionManager()


async def websocket_progress_handler(websocket: WebSocket, job_id: str):
    """
    Accept WebSocket, subscribe to Redis Pub/Sub channel for job_id,
    and forward all progress events to the client.
    """
    await manager.connect(job_id, websocket)
    channel = get_progress_channel(job_id)

    redis_conn = aioredis.Redis(
        host=settings.REDIS_HOST,
        port=settings.REDIS_PORT,
        db=0,
        decode_responses=True,
    )
    pubsub = redis_conn.pubsub()
    await pubsub.subscribe(channel)
    logger.info("Subscribed to Redis channel %s", channel)

    try:
        async for message in pubsub.listen():
            if message["type"] == "message":
                try:
                    data = json.loads(message["data"])
                    await websocket.send_json(data)
                    # If job completed/failed stop listening
                    if data.get("status") in ("COMPLETED", "FAILED", "FINALIZED"):
                        break
                except WebSocketDisconnect:
                    break
                except Exception as exc:
                    logger.warning("Error forwarding WS message: %s", exc)
                    break
    except WebSocketDisconnect:
        logger.info("WebSocket client disconnected for job %s", job_id)
    except Exception as exc:
        logger.exception("WS handler error for job %s: %s", job_id, exc)
    finally:
        await pubsub.unsubscribe(channel)
        await redis_conn.aclose()
        manager.disconnect(job_id, websocket)
