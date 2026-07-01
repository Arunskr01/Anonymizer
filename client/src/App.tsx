/**
 * App — root component orchestrating the 4-step anonymization workflow.
 */

import { useTheme } from "./hooks/useTheme";
import { useAnonymize } from "./hooks/useAnonymize";
import Layout from "./components/Layout";
import FileUpload from "./components/FileUpload";
import ColumnSelector from "./components/ColumnSelector";
import ProgressBar from "./components/ProgressBar";
import SideBySideView from "./components/SideBySideView";

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const anon = useAnonymize();

  return (
    <Layout theme={theme} onToggleTheme={toggleTheme} currentStep={anon.step}>
      {/* Error toast (shown on all steps except where inline errors are handled) */}
      {anon.error && anon.step !== "upload" && (
        <div className="mb-6 animate-fade-in rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 px-4 py-3 text-sm text-red-600 dark:text-red-400 flex items-center justify-between">
          <div className="flex items-start gap-2">
            <svg className="h-5 w-5 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
            <span>{anon.error}</span>
          </div>
          <button
            onClick={anon.clearError}
            className="ml-4 shrink-0 text-red-400 hover:text-red-600 dark:hover:text-red-300"
            aria-label="Dismiss error"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {/* ------ Step 1: Upload ------ */}
      {anon.step === "upload" && (
        <FileUpload
          onUpload={anon.handleUpload}
          isLoading={anon.isLoading}
          error={anon.error}
        />
      )}

      {/* ------ Step 2: Select Columns ------ */}
      {anon.step === "select" && anon.uploadResponse && (
        <ColumnSelector
          sheets={anon.uploadResponse.sheets}
          selectedSheet={anon.selectedSheet}
          onSelectSheet={anon.selectSheet}
          sheetData={anon.sheetData}
          selectedColumns={anon.selectedColumns}
          onToggleColumn={anon.toggleColumn}
          onSelectAll={anon.selectAllColumns}
          onDeselectAll={anon.deselectAllColumns}
          onStart={anon.startAnonymization}
          isLoading={anon.isLoading}
        />
      )}

      {/* ------ Step 3: Processing ------ */}
      {anon.step === "processing" && (
        <ProgressBar
          progress={anon.jobStatus?.progress ?? { completed: 0, total: 0 }}
          onCancel={anon.cancelAnonymization}
        />
      )}

      {/* ------ Step 4: Review & Download ------ */}
      {anon.step === "review" && anon.jobStatus?.preview && (
        <SideBySideView
          preview={anon.jobStatus.preview}
          onDownload={anon.downloadResult}
          onReset={anon.reset}
        />
      )}
    </Layout>
  );
}
