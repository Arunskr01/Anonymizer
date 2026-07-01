"""Excel processing service using openpyxl.

Handles parsing, data extraction, and anonymized workbook generation
while preserving cell formatting and structure.
"""

from __future__ import annotations

import io
from typing import Any, Dict, List, Optional, Tuple

from openpyxl import load_workbook

from ..models.schemas import SheetInfo


def parse_excel(file_path: str) -> List[SheetInfo]:
    """Parse an Excel file and return metadata for each sheet.

    Args:
        file_path: Absolute path to the .xlsx file.

    Returns:
        List of SheetInfo objects with name, row count, and column headers.
    """
    wb = load_workbook(file_path, data_only=False, read_only=True)
    sheets: List[SheetInfo] = []

    for sheet_name in wb.sheetnames:
        ws = wb[sheet_name]

        # Read column headers from the first row
        columns: List[str] = []
        first_row = next(ws.iter_rows(min_row=1, max_row=1, min_col=1, max_col=ws.max_column, values_only=True), None)
        if first_row:
            for idx, val in enumerate(first_row):
                columns.append(str(val) if val is not None else f"Column {idx + 1}")

        # Count data rows (exclude header)
        row_count = 0
        for _ in ws.iter_rows(min_row=2, min_col=1, max_col=ws.max_column, values_only=True):
            row_count += 1

        sheets.append(SheetInfo(
            name=sheet_name,
            rowCount=row_count,
            columns=columns,
        ))

    wb.close()
    return sheets


def get_sheet_data(
    file_path: str,
    sheet_name: str,
    limit: int = 100,
    offset: int = 0,
) -> Tuple[List[str], List[Dict[str, Any]]]:
    """Get data rows from a specific sheet.

    Args:
        file_path: Path to the .xlsx file.
        sheet_name: Name of the target sheet.
        limit: Maximum number of rows to return.
        offset: Number of rows to skip (0-based).

    Returns:
        Tuple of (column_names, row_dicts).
    """
    wb = load_workbook(file_path, data_only=True, read_only=True)
    ws = wb[sheet_name]

    # Read headers
    columns: List[str] = []
    first_row = next(ws.iter_rows(min_row=1, max_row=1, min_col=1, max_col=ws.max_column, values_only=True), None)
    if first_row:
        for idx, val in enumerate(first_row):
            columns.append(str(val) if val is not None else f"Column {idx + 1}")

    # Read data rows with offset/limit
    rows: List[Dict[str, Any]] = []
    row_idx = 0
    for row in ws.iter_rows(min_row=2, min_col=1, max_col=ws.max_column, values_only=True):
        if row_idx < offset:
            row_idx += 1
            continue
        if row_idx >= offset + limit:
            break

        row_dict: Dict[str, Any] = {}
        for col_idx, value in enumerate(row):
            if col_idx < len(columns):
                # Convert to serialisable types
                row_dict[columns[col_idx]] = _serialise_value(value)
        rows.append(row_dict)
        row_idx += 1

    wb.close()
    return columns, rows


def get_column_values(
    file_path: str,
    sheet_name: str,
    columns: List[str],
) -> Dict[str, List[Any]]:
    """Extract all values for the specified columns.

    Args:
        file_path: Path to the .xlsx file.
        sheet_name: Target sheet name.
        columns: List of column names to extract.

    Returns:
        Dict mapping column name → list of cell values.
    """
    wb = load_workbook(file_path, data_only=True, read_only=True)
    ws = wb[sheet_name]

    # Map column names to their 0-based indices
    headers: Dict[str, int] = {}
    first_row = next(ws.iter_rows(min_row=1, max_row=1, min_col=1, max_col=ws.max_column, values_only=True), None)
    if first_row:
        for idx, val in enumerate(first_row):
            col_name = str(val) if val is not None else ""
            if col_name in columns:
                headers[col_name] = idx

    # Collect values
    result: Dict[str, List[Any]] = {col: [] for col in columns}
    for row in ws.iter_rows(min_row=2, min_col=1, max_col=ws.max_column, values_only=True):
        row_tuple = tuple(row)
        for col_name, col_idx in headers.items():
            if col_idx < len(row_tuple):
                result[col_name].append(row_tuple[col_idx])
            else:
                result[col_name].append(None)

    wb.close()
    return result


def build_anonymized_excel(
    file_path: str,
    sheet_name: str,
    replacements: Dict[str, str],
    columns: List[str],
) -> bytes:
    """Build an anonymized copy of the Excel file.

    Opens the workbook in read/write mode (to preserve formatting),
    replaces selected cell values using the replacements map,
    and returns the result as bytes.

    Args:
        file_path: Path to the original .xlsx file.
        sheet_name: Sheet to modify.
        replacements: Mapping of original_value → anonymized_value.
        columns: List of column names that were anonymized.

    Returns:
        Bytes of the new .xlsx file.
    """
    # Must NOT use read_only mode here — we need to write back
    wb = load_workbook(file_path)
    ws = wb[sheet_name]

    # Map column names to 1-based column numbers
    headers: Dict[str, int] = {}
    for cell in ws[1]:
        col_name = str(cell.value) if cell.value is not None else ""
        if col_name in columns:
            headers[col_name] = cell.column

    # Apply replacements — formatting is preserved automatically
    for row in ws.iter_rows(min_row=2, min_col=1, max_col=ws.max_column):
        for col_name, col_num in headers.items():
            cell = row[col_num - 1]
            if cell.value is not None:
                original_str = str(cell.value)
                stripped = original_str.strip()
                if stripped in replacements:
                    replacement = replacements[stripped]
                    # Preserve original leading/trailing whitespace
                    leading = original_str[:len(original_str) - len(original_str.lstrip())]
                    trailing_idx = len(original_str.rstrip())
                    trailing = original_str[trailing_idx:] if trailing_idx > 0 else ""
                    cell.value = f"{leading}{replacement}{trailing}"

    # Serialise to bytes
    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    wb.close()
    return buffer.getvalue()


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _serialise_value(value: Any) -> Any:
    """Convert openpyxl cell values to JSON-safe types."""
    if value is None:
        return ""
    if isinstance(value, (int, float, str, bool)):
        return value
    # datetime, date, time
    return str(value)
