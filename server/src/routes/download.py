"""Download endpoint for the anonymized Excel file."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response

from ..models.schemas import JobStatus
from .anonymize import job_store
from .upload import file_store

router = APIRouter()


@router.get("/download/{job_id}")
async def download_file(job_id: str) -> Response:
    """Stream the anonymized .xlsx file back to the client.

    The response preserves the original filename with an
    ``_anonymized`` suffix.
    """
    if job_id not in job_store:
        raise HTTPException(status_code=404, detail="Job not found.")

    job = job_store[job_id]

    if job["status"] != JobStatus.COMPLETED:
        raise HTTPException(status_code=400, detail="Job has not completed yet.")

    if not job.get("result"):
        raise HTTPException(status_code=500, detail="No result data available.")

    file_id = job.get("file_id", "")
    file_info = file_store.get(file_id, {})
    original_name: str = file_info.get("name", "anonymized.xlsx")
    download_name = original_name.replace(".xlsx", "_anonymized.xlsx")

    return Response(
        content=job["result"],
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{download_name}"'},
    )
