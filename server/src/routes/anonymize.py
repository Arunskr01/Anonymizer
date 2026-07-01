"""Anonymization job creation endpoint."""

from __future__ import annotations

import asyncio
import logging
import uuid
from typing import Any, Dict, List

from fastapi import APIRouter, BackgroundTasks, HTTPException

from ..models.schemas import AnonymizeRequest, JobResponse, JobStatus, Progress
from ..services import excel_service, ollama_service
from .upload import file_store

logger = logging.getLogger(__name__)

router = APIRouter()

# In-memory job store shared with jobs.py and download.py
job_store: Dict[str, Dict[str, Any]] = {}


async def _run_anonymization(
    job_id: str,
    file_path: str,
    sheet_name: str,
    columns: List[str],
) -> None:
    """Background coroutine that drives the full anonymization pipeline."""
    job = job_store[job_id]

    try:
        # 1. Extract values for the selected columns
        column_values = excel_service.get_column_values(file_path, sheet_name, columns)

        # 2. Extract values column by column to maintain type context
        total_unique = 0
        column_unique_values: Dict[str, List[str]] = {}
        
        for col in columns:
            col_vals = []
            for v in column_values.get(col, []):
                if v is not None and str(v).strip():
                    col_vals.append(str(v).strip())
            
            # De-duplicate for this column
            unique_col_vals = list({v for v in col_vals})
            column_unique_values[col] = unique_col_vals
            total_unique += len(unique_col_vals)

        job["progress"]["total"] = total_unique
        job["status"] = JobStatus.PROCESSING

        cache: Dict[str, str] = {}

        def on_progress(completed_batches: int, total_batches: int) -> None:
            # We track progress globally across all columns based on cache size
            job["progress"]["completed"] = min(len(cache), total_unique)

        # 3. Run batched Ollama processing strictly per column
        for col, vals in column_unique_values.items():
            if not vals:
                continue
                
            cache = await ollama_service.process_all_batches(
                vals,
                cache,
                context=col,
                on_progress=on_progress,
                cancel_event=job.get("cancel_event"),
            )

            # Check for cancellation
            if job.get("cancel_event") and job["cancel_event"].is_set():
                job["status"] = JobStatus.CANCELLED
                return

        # 4. Build the anonymized Excel file
        anonymized_bytes = excel_service.build_anonymized_excel(
            file_path, sheet_name, cache, columns,
        )

        # 5. Store results
        job["result"] = anonymized_bytes
        job["cache"] = cache
        job["columns"] = columns
        job["sheet"] = sheet_name
        job["file_path"] = file_path
        job["progress"]["completed"] = total_unique
        job["status"] = JobStatus.COMPLETED

        logger.info("Job %s completed — %d unique values anonymized.", job_id, total_unique)

    except Exception as exc:
        logger.exception("Job %s failed.", job_id)
        job["status"] = JobStatus.FAILED
        job["errors"].append(str(exc))


@router.post("/anonymize", response_model=JobResponse)
async def start_anonymization(
    request: AnonymizeRequest,
    background_tasks: BackgroundTasks,
) -> JobResponse:
    """Kick off an anonymization job.

    Processing happens in the background.  Poll ``GET /api/jobs/{jobId}``
    to track progress.
    """
    if request.fileId not in file_store:
        raise HTTPException(status_code=404, detail="File not found. Please upload first.")

    if not request.columns:
        raise HTTPException(status_code=400, detail="Select at least one column to anonymize.")

    file_info = file_store[request.fileId]

    job_id = str(uuid.uuid4())
    cancel_event = asyncio.Event()

    job_store[job_id] = {
        "status": JobStatus.PENDING,
        "progress": {"completed": 0, "total": 0},
        "errors": [],
        "result": None,
        "cache": {},
        "cancel_event": cancel_event,
        "file_id": request.fileId,
    }

    background_tasks.add_task(
        _run_anonymization,
        job_id,
        file_info["path"],
        request.sheet,
        request.columns,
    )

    return JobResponse(
        jobId=job_id,
        status=JobStatus.PENDING,
        progress=Progress(completed=0, total=0),
    )
