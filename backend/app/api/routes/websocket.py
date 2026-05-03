from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.websocket.manager import websocket_progress_handler

router = APIRouter()


@router.websocket("/ws/progress/{job_id}")
async def progress_websocket(websocket: WebSocket, job_id: str):
    """WebSocket endpoint that streams real-time job progress events."""
    await websocket_progress_handler(websocket, job_id)
