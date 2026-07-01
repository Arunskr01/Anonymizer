/**
 * SideBySideView — synchronized original vs. anonymized table comparison.
 *
 * Changed cells are highlighted.  Both tables share the same scroll position.
 */

import { useCallback, useRef } from "react";
import type { PreviewData } from "../services/api";

interface Props {
  preview: PreviewData;
  onDownload: () => void;
  onReset: () => void;
}

export default function SideBySideView({ preview, onDownload, onReset }: Props) {
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const syncing = useRef(false);

  const { original, anonymized, columns, anonymizedColumns } = preview;

  /* ---- synchronised scroll ---- */

  const handleScroll = useCallback((source: "left" | "right") => {
    if (syncing.current) return;
    syncing.current = true;

    const src = source === "left" ? leftRef.current : rightRef.current;
    const dst = source === "left" ? rightRef.current : leftRef.current;

    if (src && dst) {
      dst.scrollTop = src.scrollTop;
      dst.scrollLeft = src.scrollLeft;
    }

    requestAnimationFrame(() => {
      syncing.current = false;
    });
  }, []);

  const isChanged = (rowIdx: number, col: string) => {
    if (!anonymizedColumns.includes(col)) return false;
    return String(original[rowIdx]?.[col] ?? "") !== String(anonymized[rowIdx]?.[col] ?? "");
  };

  const changedCount = original.reduce((sum, _, idx) => {
    return sum + columns.filter((c) => isChanged(idx, c)).length;
  }, 0);

  return (
    <div className="animate-fade-in-up space-y-6">
      {/* Summary */}
      <div className="glass rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <svg className="h-5 w-5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Anonymization Complete
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            <span className="font-semibold text-indigo-600 dark:text-indigo-400">{changedCount}</span> cells replaced across{" "}
            <span className="font-semibold">{anonymizedColumns.length}</span> column{anonymizedColumns.length !== 1 ? "s" : ""}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onReset}
            aria-label="Start over with a new file"
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5
                       bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300
                       text-sm font-medium
                       hover:bg-slate-200 dark:hover:bg-slate-700
                       transition-colors duration-200"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182" />
            </svg>
            New File
          </button>
          <button
            id="download-button"
            onClick={onDownload}
            aria-label="Download anonymized file"
            className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5
                       gradient-primary text-white font-semibold text-sm
                       shadow-lg shadow-indigo-500/30
                       hover:shadow-xl hover:shadow-indigo-500/40
                       hover:scale-[1.03] active:scale-[0.98]
                       transition-all duration-200"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
            </svg>
            Download .xlsx
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded bg-amber-100 dark:bg-amber-400/20 border border-amber-300 dark:border-amber-500/30" />
          Changed cell
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
          Unchanged
        </span>
      </div>

      {/* Tables */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Original */}
        <div className="glass rounded-2xl overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200/60 dark:border-white/[0.06]">
            <h3 className="text-sm font-bold text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-slate-400" />
              Original
            </h3>
          </div>
          <div
            ref={leftRef}
            onScroll={() => handleScroll("left")}
            className="overflow-auto max-h-[480px]"
          >
            <table className="data-table">
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th key={col}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {original.map((row, idx) => (
                  <tr key={idx}>
                    {columns.map((col) => (
                      <td key={col} className={isChanged(idx, col) ? "cell-changed" : ""}>
                        {String(row[col] ?? "")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Anonymized */}
        <div className="glass rounded-2xl overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200/60 dark:border-white/[0.06]">
            <h3 className="text-sm font-bold text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Anonymized
            </h3>
          </div>
          <div
            ref={rightRef}
            onScroll={() => handleScroll("right")}
            className="overflow-auto max-h-[480px]"
          >
            <table className="data-table">
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th key={col}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {anonymized.map((row, idx) => (
                  <tr key={idx}>
                    {columns.map((col) => (
                      <td key={col} className={isChanged(idx, col) ? "cell-changed" : ""}>
                        {String(row[col] ?? "")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
