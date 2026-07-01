/**
 * Layout — app shell with header, step indicator, and content area.
 */

import type { ReactNode } from "react";
import type { Theme } from "../hooks/useTheme";
import type { Step } from "../hooks/useAnonymize";
import ThemeToggle from "./ThemeToggle";

interface Props {
  theme: Theme;
  onToggleTheme: () => void;
  currentStep: Step;
  children: ReactNode;
}

const STEPS: { key: Step; label: string; icon: string }[] = [
  { key: "upload", label: "Upload", icon: "1" },
  { key: "select", label: "Select Columns", icon: "2" },
  { key: "processing", label: "Processing", icon: "3" },
  { key: "review", label: "Review", icon: "4" },
];

const stepIndex = (s: Step) => STEPS.findIndex((x) => x.key === s);

export default function Layout({ theme, onToggleTheme, currentStep, children }: Props) {
  const activeIdx = stepIndex(currentStep);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950/20 transition-colors duration-500">
      {/* ------- Header ------- */}
      <header className="sticky top-0 z-50 glass border-b border-slate-200/60 dark:border-white/[0.06]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl gradient-primary shadow-lg shadow-indigo-500/25">
              <svg className="h-5 w-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
                Docuzone
              </h1>
              <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500 tracking-wide uppercase">
                AI-Powered · Local · Secure
              </p>
            </div>
          </div>

          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>

        {/* ------- Step Indicator ------- */}
        <div className="mx-auto max-w-2xl px-4 pb-3 sm:px-6">
          <div className="flex items-center justify-between">
            {STEPS.map((step, idx) => {
              const isActive = idx === activeIdx;
              const isComplete = idx < activeIdx;

              return (
                <div key={step.key} className="flex items-center flex-1 last:flex-none">
                  {/* Circle */}
                  <div className="flex flex-col items-center gap-1">
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-all duration-500
                        ${isComplete
                          ? "gradient-primary text-white shadow-md shadow-indigo-500/30 scale-90"
                          : isActive
                            ? "gradient-primary text-white shadow-lg shadow-indigo-500/40 scale-110 ring-4 ring-indigo-500/20"
                            : "bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400"
                        }`}
                    >
                      {isComplete ? (
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      ) : (
                        step.icon
                      )}
                    </div>
                    <span
                      className={`text-[10px] font-semibold tracking-wide transition-colors duration-300
                        ${isActive
                          ? "text-indigo-600 dark:text-indigo-400"
                          : isComplete
                            ? "text-slate-500 dark:text-slate-400"
                            : "text-slate-400 dark:text-slate-500"
                        }`}
                    >
                      {step.label}
                    </span>
                  </div>

                  {/* Connector line */}
                  {idx < STEPS.length - 1 && (
                    <div className="flex-1 mx-2 mt-[-18px]">
                      <div
                        className={`h-0.5 rounded-full transition-all duration-500
                          ${idx < activeIdx
                            ? "bg-gradient-to-r from-indigo-500 to-violet-500"
                            : "bg-slate-200 dark:bg-slate-700"
                          }`}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </header>

      {/* ------- Main Content ------- */}
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {children}
      </main>

      {/* ------- Footer ------- */}
      <footer className="border-t border-slate-200/60 dark:border-white/[0.06] py-4">
        <p className="text-center text-xs text-slate-400 dark:text-slate-600">
          All processing happens locally — your data never leaves this machine.
        </p>
      </footer>
    </div>
  );
}
