/**
 * Core application state machine for the anonymization workflow.
 *
 * Manages the full lifecycle:
 *   Upload → Select Columns → Processing → Review & Download
 */

import { useCallback, useRef, useState } from "react";
import * as api from "../services/api";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type Step = "upload" | "select" | "processing" | "review";

export interface AppState {
  step: Step;
  file: File | null;
  uploadResponse: api.UploadResponse | null;
  selectedSheet: string;
  selectedColumns: string[];
  sheetData: api.SheetDataResponse | null;
  jobId: string | null;
  jobStatus: api.JobDetailResponse | null;
  error: string | null;
  isLoading: boolean;
}

const INITIAL_STATE: AppState = {
  step: "upload",
  file: null,
  uploadResponse: null,
  selectedSheet: "",
  selectedColumns: [],
  sheetData: null,
  jobId: null,
  jobStatus: null,
  error: null,
  isLoading: false,
};

/* ------------------------------------------------------------------ */
/* Hook                                                                */
/* ------------------------------------------------------------------ */

export function useAnonymize() {
  const [state, setState] = useState<AppState>(INITIAL_STATE);
  const pollingRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* ---------- helpers ------------------------------------------------ */

  const setError = useCallback(
    (error: string | null) => setState((p) => ({ ...p, error })),
    [],
  );

  const clearError = useCallback(() => setError(null), [setError]);

  /* ---------- upload ------------------------------------------------- */

  const handleUpload = useCallback(async (file: File) => {
    setState((p) => ({ ...p, isLoading: true, error: null, file }));
    try {
      const response = await api.uploadFile(file);
      const firstSheet = response.sheets[0]?.name ?? "";

      let sheetData: api.SheetDataResponse | null = null;
      if (firstSheet) {
        sheetData = await api.getSheetData(response.fileId, firstSheet);
      }

      setState((p) => ({
        ...p,
        uploadResponse: response,
        selectedSheet: firstSheet,
        sheetData,
        step: "select",
        isLoading: false,
      }));
    } catch (e: unknown) {
      setState((p) => ({
        ...p,
        error: e instanceof Error ? e.message : "Upload failed",
        isLoading: false,
      }));
    }
  }, []);

  /* ---------- sheet selection ---------------------------------------- */

  const selectSheet = useCallback(
    async (sheetName: string) => {
      const resp = state.uploadResponse;
      if (!resp) return;
      setState((p) => ({ ...p, isLoading: true, selectedSheet: sheetName }));
      try {
        const sheetData = await api.getSheetData(resp.fileId, sheetName);
        setState((p) => ({ ...p, sheetData, isLoading: false, selectedColumns: [] }));
      } catch (e: unknown) {
        setState((p) => ({
          ...p,
          error: e instanceof Error ? e.message : "Failed to load sheet",
          isLoading: false,
        }));
      }
    },
    [state.uploadResponse],
  );

  /* ---------- column toggling ---------------------------------------- */

  const toggleColumn = useCallback((col: string) => {
    setState((p) => ({
      ...p,
      selectedColumns: p.selectedColumns.includes(col)
        ? p.selectedColumns.filter((c) => c !== col)
        : [...p.selectedColumns, col],
    }));
  }, []);

  const selectAllColumns = useCallback(() => {
    setState((p) => ({
      ...p,
      selectedColumns: p.sheetData ? [...p.sheetData.columns] : [],
    }));
  }, []);

  const deselectAllColumns = useCallback(() => {
    setState((p) => ({ ...p, selectedColumns: [] }));
  }, []);

  /* ---------- anonymization ----------------------------------------- */

  const startAnonymization = useCallback(async () => {
    const { uploadResponse, selectedSheet, selectedColumns } = state;
    if (!uploadResponse || !selectedSheet || selectedColumns.length === 0) return;

    setState((p) => ({ ...p, step: "processing", error: null }));

    try {
      const response = await api.startAnonymize({
        fileId: uploadResponse.fileId,
        sheet: selectedSheet,
        columns: selectedColumns,
      });

      setState((p) => ({ ...p, jobId: response.jobId }));

      // Start polling loop
      const poll = async () => {
        try {
          const status = await api.getJobStatus(response.jobId);
          setState((p) => ({ ...p, jobStatus: status }));

          if (status.status === "completed") {
            setState((p) => ({ ...p, step: "review" }));
            return;
          }
          if (status.status === "failed") {
            setState((p) => ({
              ...p,
              error: status.errors.join(", ") || "Anonymization failed.",
              step: "select",
            }));
            return;
          }
          if (status.status === "cancelled") {
            setState((p) => ({ ...p, step: "select" }));
            return;
          }

          pollingRef.current = setTimeout(poll, 1000);
        } catch (e: unknown) {
          setState((p) => ({
            ...p,
            error: e instanceof Error ? e.message : "Polling error",
          }));
        }
      };

      pollingRef.current = setTimeout(poll, 500);
    } catch (e: unknown) {
      setState((p) => ({
        ...p,
        error: e instanceof Error ? e.message : "Failed to start anonymization",
        step: "select",
      }));
    }
  }, [state]);

  /* ---------- cancel ------------------------------------------------- */

  const cancelAnonymization = useCallback(async () => {
    if (pollingRef.current) clearTimeout(pollingRef.current);
    if (!state.jobId) return;

    try {
      await api.cancelJob(state.jobId);
    } catch {
      /* best-effort */
    }
    setState((p) => ({ ...p, step: "select", jobId: null, jobStatus: null }));
  }, [state.jobId]);

  /* ---------- download ----------------------------------------------- */

  const downloadResult = useCallback(async () => {
    if (!state.jobId) return;
    try {
      const blob = await api.downloadFile(state.jobId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        state.file?.name?.replace(".xlsx", "_anonymized.xlsx") ?? "anonymized.xlsx";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      setState((p) => ({
        ...p,
        error: e instanceof Error ? e.message : "Download failed",
      }));
    }
  }, [state.jobId, state.file]);

  /* ---------- reset -------------------------------------------------- */

  const reset = useCallback(() => {
    if (pollingRef.current) clearTimeout(pollingRef.current);
    setState(INITIAL_STATE);
  }, []);

  /* ---------- public API --------------------------------------------- */

  return {
    ...state,
    handleUpload,
    selectSheet,
    toggleColumn,
    selectAllColumns,
    deselectAllColumns,
    startAnonymization,
    cancelAnonymization,
    downloadResult,
    reset,
    setError,
    clearError,
  } as const;
}
