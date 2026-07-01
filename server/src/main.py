"""FastAPI application entry point.

Run with:
    uvicorn server.src.main:app --reload --port 3001
"""

from __future__ import annotations

import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .routes import anonymize, download, jobs, upload

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(name)s — %(message)s",
)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Excel Data Anonymizer",
    description="Anonymize sensitive data in Excel spreadsheets using a local Ollama LLM.",
    version="1.0.0",
)

# ------------------------------------------------------------------
# CORS — allow the Vite dev server and common local origins
# ------------------------------------------------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ------------------------------------------------------------------
# Routers
# ------------------------------------------------------------------
app.include_router(upload.router, prefix="/api", tags=["Upload"])
app.include_router(anonymize.router, prefix="/api", tags=["Anonymize"])
app.include_router(jobs.router, prefix="/api", tags=["Jobs"])
app.include_router(download.router, prefix="/api", tags=["Download"])


# ------------------------------------------------------------------
# Health check
# ------------------------------------------------------------------
@app.get("/api/health", tags=["Health"])
async def health_check() -> dict:
    """Return service health and Ollama connectivity status."""
    from .services.ollama_service import check_ollama_health

    ollama_ok = await check_ollama_health()
    return {
        "status": "ok",
        "ollama": "connected" if ollama_ok else "unavailable",
        "model": settings.OLLAMA_MODEL,
    }


@app.on_event("startup")
async def startup_event() -> None:
    """Log startup configuration."""
    logger.info("Starting Excel Data Anonymizer API on port %s", settings.PORT)
    logger.info("Ollama endpoint: %s  model: %s", settings.OLLAMA_BASE_URL, settings.OLLAMA_MODEL)
    logger.info("Upload dir: %s  max size: %d MB", settings.UPLOAD_DIR, settings.MAX_FILE_SIZE_MB)
