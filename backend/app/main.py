import logging
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.core.database import init_db
from app.api.routes import documents, websocket

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s – %(message)s",
)

logger = logging.getLogger(__name__)


def create_application() -> FastAPI:
    app = FastAPI(
        title=settings.APP_NAME,
        description="Production-grade async document processing workflow system",
        version="1.0.0",
        docs_url="/api/docs",
        redoc_url="/api/redoc",
    )

    # CORS – allow all origins for dev; restrict in production
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Mount API routers
    app.include_router(documents.router, prefix=settings.API_PREFIX, tags=["documents"])
    app.include_router(websocket.router, prefix="", tags=["websocket"])

    @app.on_event("startup")
    async def on_startup():
        logger.info("Starting %s …", settings.APP_NAME)
        init_db()
        os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
        logger.info("Database tables initialised")

    @app.get("/health", tags=["health"])
    async def health_check():
        return {"status": "ok", "service": settings.APP_NAME}

    return app


app = create_application()
