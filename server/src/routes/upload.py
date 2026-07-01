"""File upload and sheet data endpoints."""

from __future__ import annotations

import os
import uuid
from typing import Any, Dict

from fastapi import APIRouter, File, HTTPException, Query, UploadFile

from ..config import settings
from ..models.schemas import UploadResponse
from ..services import excel_service

router = APIRouter()

# In-memory store: fileId → {path, name, size}
file_store: Dict[str, Dict[str, Any]] = {}


@router.post("/upload", response_model=UploadResponse)
async def upload_file(file: UploadFile = File(...)) -> UploadResponse:
    """Upload and parse an Excel (.xlsx) file.

    Returns file metadata and sheet information so the frontend
    can display column selectors and data previews.
    """
    if not file.filename or not file.filename.endswith(".xlsx"):
        raise HTTPException(status_code=400, detail="Only .xlsx files are supported.")

    content = await file.read()
    size_mb = len(content) / (1024 * 1024)
    if size_mb > settings.MAX_FILE_SIZE_MB:
        raise HTTPException(
            status_code=400,
            detail=f"File is too large ({size_mb:.1f} MB). Maximum allowed is {settings.MAX_FILE_SIZE_MB} MB.",
        )

    file_id = str(uuid.uuid4())
    file_path = str(settings.UPLOAD_DIR / f"{file_id}.xlsx")

    with open(file_path, "wb") as f:
        f.write(content)

    try:
        sheets = excel_service.parse_excel(file_path)
    except Exception as exc:
        os.remove(file_path)
        raise HTTPException(status_code=400, detail=f"Failed to parse Excel file: {exc}")

    file_store[file_id] = {
        "path": file_path,
        "name": file.filename,
        "size": len(content),
    }

    return UploadResponse(
        fileId=file_id,
        fileName=file.filename,
        fileSize=len(content),
        sheets=sheets,
    )


@router.get("/files/{file_id}/sheets/{sheet_name}/data")
async def get_sheet_data(
    file_id: str,
    sheet_name: str,
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
) -> Dict[str, Any]:
    """Return paginated row data for a specific sheet.

    Used by the frontend to render data previews before and after
    column selection.
    """
    if file_id not in file_store:
        raise HTTPException(status_code=404, detail="File not found.")

    file_info = file_store[file_id]
    try:
        columns, rows = excel_service.get_sheet_data(
            file_info["path"], sheet_name, limit, offset,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to read sheet data: {exc}")

    return {"columns": columns, "rows": rows, "total": len(rows)}
