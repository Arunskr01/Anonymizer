"""Job status and cancellation endpoints."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..models.schemas import (
    JobDetailResponse,
    JobStatus,
    PreviewData,
    Progress,
)
from ..services import excel_service
from .anonymize import job_store
from .upload import file_store

router = APIRouter()


@router.get("/jobs/{job_id}", response_model=JobDetailResponse)
async def get_job_status(job_id: str) -> JobDetailResponse:
    """Return current job status, progress, and preview data (when complete)."""
    if job_id not in job_store:
        raise HTTPException(status_code=404, detail="Job not found.")

    job = job_store[job_id]

    # Build preview when the job is done
    preview = None
    if job["status"] == JobStatus.COMPLETED and job.get("file_path"):
        try:
            columns, original_rows = excel_service.get_sheet_data(
                job["file_path"], job["sheet"], limit=100,
            )
            cache = job.get("cache", {})
            anon_cols = job.get("columns", [])

            anonymized_rows = []
            for row in original_rows:
                anon_row = dict(row)
                for col in anon_cols:
                    if col in anon_row:
                        orig = str(anon_row[col]) if anon_row[col] else ""
                        stripped = orig.strip()
                        if stripped in cache:
                            replacement = cache[stripped]
                            leading = orig[:len(orig) - len(orig.lstrip())]
                            trailing_idx = len(orig.rstrip())
                            trailing = orig[trailing_idx:] if trailing_idx > 0 else ""
                            anon_row[col] = f"{leading}{replacement}{trailing}"
                        else:
                            anon_row[col] = orig
                anonymized_rows.append(anon_row)

            preview = PreviewData(
                original=original_rows,
                anonymized=anonymized_rows,
                columns=columns,
                anonymizedColumns=anon_cols,
            )
        except Exception:
            pass  # Preview is best-effort

    return JobDetailResponse(
        jobId=job_id,
        status=job["status"],
        progress=Progress(**job["progress"]),
        errors=job["errors"],
        preview=preview,
    )


@router.delete("/jobs/{job_id}")
async def cancel_job(job_id: str) -> dict:
    """Cancel a pending or in-progress job."""
    if job_id not in job_store:
        raise HTTPException(status_code=404, detail="Job not found.")

    job = job_store[job_id]

    if job["status"] in (JobStatus.PENDING, JobStatus.PROCESSING):
        cancel_evt = job.get("cancel_event")
        if cancel_evt:
            cancel_evt.set()
        job["status"] = JobStatus.CANCELLED
        return {"message": "Job cancelled."}

    return {"message": f"Job is already {job['status'].value}."}
