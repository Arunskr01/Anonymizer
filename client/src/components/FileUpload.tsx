/**
 * FileUpload — drag-and-drop zone with file picker fallback.
 *
 * Shows file metadata after selection and an Upload button to trigger
 * the actual upload to the backend.
 */

import { useCallback, useRef, useState } from "react";

interface Props {
  onUpload: (file: File) => void;
  isLoading: boolean;
  error: string | null;
}

export default function FileUpload({ onUpload, isLoading, error }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  /* ---- drag handlers ---- */

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const dropped = e.dataTransfer.files[0];
    if (dropped?.name.endsWith(".xlsx")) {
      setFile(dropped);
    }
  }, []);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] ?? null;
    if (selected) setFile(selected);
  }, []);

  const handleSubmit = useCallback(() => {
    if (file) onUpload(file);
  }, [file, onUpload]);

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="mx-auto max-w-2xl animate-fade-in-up">
      {/* Drop zone */}
      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`drop-zone group relative cursor-pointer rounded-2xl border-2 border-dashed p-12 text-center transition-all duration-300
          ${isDragging
            ? "drag-over"
            : "border-slate-300 dark:border-slate-600 hover:border-indigo-400 dark:hover:border-indigo-500"
          }
          ${file ? "bg-indigo-50/50 dark:bg-indigo-500/[0.05]" : ""}
        `}
      >
        <input
          ref={inputRef}
          id="file-input"
          type="file"
          accept=".xlsx"
          onChange={handleChange}
          className="hidden"
          aria-label="Select an Excel file to upload"
        />

        {/* Icon */}
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-100 to-violet-100 dark:from-indigo-500/20 dark:to-violet-500/20 group-hover:scale-110 transition-transform duration-300">
          <svg className="h-8 w-8 text-indigo-500 dark:text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
          </svg>
        </div>

        {file ? (
          <div className="space-y-1">
            <p className="text-base font-semibold text-slate-800 dark:text-slate-200">
              {file.name}
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {formatSize(file.size)} · Click or drop to replace
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            <p className="text-base font-semibold text-slate-700 dark:text-slate-300">
              Drop your Excel file here
            </p>
            <p className="text-sm text-slate-400 dark:text-slate-500">
              or <span className="text-indigo-500 dark:text-indigo-400 font-medium">click to browse</span> · .xlsx files only
            </p>
          </div>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="mt-4 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 px-4 py-3 text-sm text-red-600 dark:text-red-400 animate-fade-in">
          <div className="flex items-start gap-2">
            <svg className="h-5 w-5 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
            {error}
          </div>
        </div>
      )}

      {/* Upload button */}
      {file && (
        <div className="mt-6 flex justify-center animate-fade-in">
          <button
            id="upload-button"
            onClick={handleSubmit}
            disabled={isLoading}
            aria-label="Upload selected file"
            className="group relative inline-flex items-center gap-2.5 rounded-xl px-8 py-3
                       gradient-primary text-white font-semibold text-sm
                       shadow-lg shadow-indigo-500/30
                       hover:shadow-xl hover:shadow-indigo-500/40
                       hover:scale-[1.03] active:scale-[0.98]
                       disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:scale-100
                       transition-all duration-200"
          >
            {isLoading ? (
              <>
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Uploading…
              </>
            ) : (
              <>
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                </svg>
                Upload &amp; Analyze
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
