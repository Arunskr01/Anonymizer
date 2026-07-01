/**
 * ColumnSelector — toggle columns for anonymization with a data preview table.
 *
 * Left panel: column list with toggle switches.
 * Right panel: scrollable data preview table.
 */

import type { SheetInfo, SheetDataResponse } from "../services/api";

interface Props {
  sheets: SheetInfo[];
  selectedSheet: string;
  onSelectSheet: (name: string) => void;
  sheetData: SheetDataResponse | null;
  selectedColumns: string[];
  onToggleColumn: (col: string) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onStart: () => void;
  isLoading: boolean;
}

export default function ColumnSelector({
  sheets,
  selectedSheet,
  onSelectSheet,
  sheetData,
  selectedColumns,
  onToggleColumn,
  onSelectAll,
  onDeselectAll,
  onStart,
  isLoading,
}: Props) {
  const columns = sheetData?.columns ?? [];
  const rows = sheetData?.rows ?? [];

  return (
    <div className="animate-fade-in-up space-y-6">
      {/* Sheet Tabs */}
      {sheets.length > 1 && (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mr-1">
            Sheet:
          </span>
          {sheets.map((s) => (
            <button
              key={s.name}
              onClick={() => onSelectSheet(s.name)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-all duration-200
                ${s.name === selectedSheet
                  ? "gradient-primary text-white shadow-md shadow-indigo-500/25"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              aria-label={`Select sheet ${s.name}`}
            >
              {s.name}
              <span className="ml-1.5 text-xs opacity-60">({s.rowCount} rows)</span>
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ---------- Left: Column toggles ---------- */}
        <div className="lg:col-span-1">
          <div className="glass rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-800 dark:text-white uppercase tracking-wider">
                Columns
              </h2>
              <div className="flex gap-1.5">
                <button
                  onClick={onSelectAll}
                  className="rounded-lg px-2.5 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 transition-colors"
                  aria-label="Select all columns"
                >
                  All
                </button>
                <button
                  onClick={onDeselectAll}
                  className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                  aria-label="Deselect all columns"
                >
                  None
                </button>
              </div>
            </div>

            <div className="space-y-1.5 max-h-[400px] overflow-y-auto pr-1">
              {columns.map((col) => {
                const checked = selectedColumns.includes(col);
                // Show first 2 non-empty values as preview
                const preview = rows
                  .map((r) => r[col])
                  .filter((v) => v !== "" && v != null)
                  .slice(0, 2)
                  .map(String);

                return (
                  <button
                    key={col}
                    onClick={() => onToggleColumn(col)}
                    className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all duration-200
                      ${checked
                        ? "bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/20"
                        : "bg-slate-50 dark:bg-slate-800/50 border border-transparent hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    aria-label={`${checked ? "Deselect" : "Select"} column ${col}`}
                    aria-pressed={checked}
                  >
                    {/* Toggle */}
                    <div
                      className="toggle-switch shrink-0"
                      data-checked={String(checked)}
                      role="switch"
                      aria-checked={checked}
                    >
                      <span className="toggle-knob" />
                    </div>

                    {/* Info */}
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-medium truncate ${checked ? "text-indigo-700 dark:text-indigo-300" : "text-slate-700 dark:text-slate-300"}`}>
                        {col}
                      </p>
                      {preview.length > 0 && (
                        <p className="text-xs text-slate-400 dark:text-slate-500 truncate mt-0.5">
                          {preview.join(", ")}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selection summary */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-700/50">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                <span className="font-bold text-indigo-600 dark:text-indigo-400">{selectedColumns.length}</span> of {columns.length} columns selected
              </p>
            </div>
          </div>

          {/* Start button */}
          <div className="mt-4">
            <button
              id="start-anonymize-button"
              onClick={onStart}
              disabled={selectedColumns.length === 0 || isLoading}
              aria-label="Start anonymization"
              className="w-full group relative inline-flex items-center justify-center gap-2.5 rounded-xl px-6 py-3.5
                         gradient-primary text-white font-semibold text-sm
                         shadow-lg shadow-indigo-500/30
                         hover:shadow-xl hover:shadow-indigo-500/40
                         hover:scale-[1.02] active:scale-[0.98]
                         disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100
                         transition-all duration-200"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456z" />
              </svg>
              Start Anonymization
            </button>
          </div>
        </div>

        {/* ---------- Right: Data preview ---------- */}
        <div className="lg:col-span-2">
          <div className="glass rounded-2xl overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200/60 dark:border-white/[0.06] flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-800 dark:text-white uppercase tracking-wider">
                Data Preview
              </h2>
              <span className="text-xs text-slate-400 dark:text-slate-500">
                Showing {rows.length} rows
              </span>
            </div>
            <div className="overflow-auto max-h-[520px]">
              {rows.length > 0 ? (
                <table className="data-table">
                  <thead>
                    <tr>
                      {columns.map((col) => (
                        <th key={col}>
                          <div className="flex items-center gap-1.5">
                            {selectedColumns.includes(col) && (
                              <span className="inline-block h-2 w-2 rounded-full gradient-primary shrink-0" />
                            )}
                            {col}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, idx) => (
                      <tr key={idx}>
                        {columns.map((col) => (
                          <td
                            key={col}
                            className={selectedColumns.includes(col) ? "bg-indigo-50/40 dark:bg-indigo-500/[0.04]" : ""}
                          >
                            {String(row[col] ?? "")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="flex items-center justify-center py-16 text-sm text-slate-400 dark:text-slate-500">
                  No data to preview
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
