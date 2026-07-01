/**
 * ProgressBar — animated processing indicator with cancel support.
 */

import type { Progress } from "../services/api";

interface Props {
  progress: Progress;
  onCancel: () => void;
}

export default function ProgressBar({ progress, onCancel }: Props) {
  const { completed, total } = progress;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const isIndeterminate = total === 0;

  return (
    <div className="mx-auto max-w-lg animate-fade-in-up">
      <div className="glass rounded-2xl p-8 text-center space-y-6">
        {/* Animated icon */}
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full gradient-primary-subtle">
          <svg
            className="h-10 w-10 text-indigo-500 dark:text-indigo-400 animate-spin-slow"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456z"
            />
          </svg>
        </div>

        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-white">
            Anonymizing Your Data
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            AI is generating realistic replacements…
          </p>
        </div>

        {/* Progress bar */}
        <div className="space-y-2">
          <div className="relative h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
            {isIndeterminate ? (
              <div className="absolute inset-0 rounded-full gradient-primary opacity-70">
                <div className="absolute inset-0 animate-shimmer bg-gradient-to-r from-transparent via-white/30 to-transparent" />
              </div>
            ) : (
              <div
                className="h-full rounded-full gradient-primary transition-all duration-500 ease-out relative"
                style={{ width: `${pct}%` }}
              >
                <div className="absolute inset-0 animate-shimmer bg-gradient-to-r from-transparent via-white/25 to-transparent" />
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-indigo-600 dark:text-indigo-400">
              {isIndeterminate ? "Preparing…" : `${pct}%`}
            </span>
            <span className="text-slate-400 dark:text-slate-500">
              {total > 0
                ? `${completed} of ${total} unique values`
                : "Analyzing spreadsheet…"}
            </span>
          </div>
        </div>

        {/* Cancel */}
        <button
          id="cancel-button"
          onClick={onCancel}
          aria-label="Cancel anonymization"
          className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5
                     bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300
                     text-sm font-medium
                     hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400
                     transition-colors duration-200"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
          Cancel
        </button>
      </div>
    </div>
  );
}
