/**
 * API client for the Excel Data Anonymizer backend.
 *
 * Every function maps to a single REST endpoint and returns typed data.
 * All errors are thrown as `Error` instances with a human-readable message.
 */

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:3001";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export interface SheetInfo {
  name: string;
  rowCount: number;
  columns: string[];
}

export interface UploadResponse {
  fileId: string;
  fileName: string;
  fileSize: number;
  sheets: SheetInfo[];
}

export interface AnonymizeRequest {
  fileId: string;
  sheet: string;
  columns: string[];
}

export interface Progress {
  completed: number;
  total: number;
}

export type Status = "pending" | "processing" | "completed" | "failed" | "cancelled";

export interface JobResponse {
  jobId: string;
  status: Status;
  progress: Progress;
  errors: string[];
}

export interface PreviewData {
  original: Record<string, unknown>[];
  anonymized: Record<string, unknown>[];
  columns: string[];
  anonymizedColumns: string[];
}

export interface JobDetailResponse extends JobResponse {
  preview: PreviewData | null;
}

export interface SheetDataResponse {
  columns: string[];
  rows: Record<string, unknown>[];
  total: number;
}

export interface HealthResponse {
  status: string;
  ollama: string;
  model: string;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) detail = body.detail;
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

/* ------------------------------------------------------------------ */
/* Endpoints                                                           */
/* ------------------------------------------------------------------ */

/** Upload an Excel file and receive parsed metadata. */
export async function uploadFile(file: File): Promise<UploadResponse> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${API_BASE}/api/upload`, { method: "POST", body: form });
  return handleResponse<UploadResponse>(res);
}

/** Fetch paginated row data for a sheet. */
export async function getSheetData(
  fileId: string,
  sheetName: string,
  limit = 100,
  offset = 0,
): Promise<SheetDataResponse> {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  const res = await fetch(
    `${API_BASE}/api/files/${fileId}/sheets/${encodeURIComponent(sheetName)}/data?${params}`,
  );
  return handleResponse<SheetDataResponse>(res);
}

/** Start an anonymization job (async — returns immediately). */
export async function startAnonymize(req: AnonymizeRequest): Promise<JobResponse> {
  const res = await fetch(`${API_BASE}/api/anonymize`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  return handleResponse<JobResponse>(res);
}

/** Poll job status (includes preview data when complete). */
export async function getJobStatus(jobId: string): Promise<JobDetailResponse> {
  const res = await fetch(`${API_BASE}/api/jobs/${jobId}`);
  return handleResponse<JobDetailResponse>(res);
}

/** Cancel a running job. */
export async function cancelJob(jobId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/jobs/${jobId}`, { method: "DELETE" });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as Record<string, string>).detail || "Failed to cancel job");
  }
}

/** Download the anonymized .xlsx file as a Blob. */
export async function downloadFile(jobId: string): Promise<Blob> {
  const res = await fetch(`${API_BASE}/api/download/${jobId}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as Record<string, string>).detail || "Download failed");
  }
  return res.blob();
}

/** Health check — returns Ollama connectivity status. */
export async function checkHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE}/api/health`);
  return handleResponse<HealthResponse>(res);
}
