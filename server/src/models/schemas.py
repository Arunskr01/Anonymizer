"""Pydantic models for API request/response schemas."""

from __future__ import annotations

from enum import Enum
from typing import Any, Dict, List, Optional

from pydantic import BaseModel


class SheetInfo(BaseModel):
    """Metadata for a single worksheet."""

    name: str
    rowCount: int
    columns: List[str]


class UploadResponse(BaseModel):
    """Response returned after a successful file upload."""

    fileId: str
    fileName: str
    fileSize: int
    sheets: List[SheetInfo]


class AnonymizeRequest(BaseModel):
    """Request body to start an anonymization job."""

    fileId: str
    sheet: str
    columns: List[str]


class JobStatus(str, Enum):
    """Possible states of an anonymization job."""

    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


class Progress(BaseModel):
    """Tracks batch processing progress."""

    completed: int
    total: int


class JobResponse(BaseModel):
    """Lightweight job status returned when creating or listing jobs."""

    jobId: str
    status: JobStatus
    progress: Progress
    errors: List[str] = []


class PreviewData(BaseModel):
    """Side-by-side preview data for completed jobs."""

    original: List[Dict[str, Any]]
    anonymized: List[Dict[str, Any]]
    columns: List[str]
    anonymizedColumns: List[str]


class JobDetailResponse(BaseModel):
    """Full job detail including preview data when complete."""

    jobId: str
    status: JobStatus
    progress: Progress
    errors: List[str] = []
    preview: Optional[PreviewData] = None
