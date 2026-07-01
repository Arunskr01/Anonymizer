# Excel Data Anonymizer — Project Specification

> A full-stack web application that anonymizes sensitive data in Excel spreadsheets using a locally running Ollama language model (`qwen2.5:3b`). Sensitive cell values are replaced with semantically equivalent but fictitious alternatives — preserving data structure, realism, and formatting while protecting personal information.

---

## Table of Contents

1. [Overview](#overview)
2. [Anonymization Examples](#anonymization-examples)
3. [Technology Stack](#technology-stack)
4. [Core Features](#core-features)
5. [AI Anonymization Requirements](#ai-anonymization-requirements)
6. [Functional Requirements](#functional-requirements)
7. [Non-Functional Requirements](#non-functional-requirements)
8. [API Design](#api-design)
9. [Nice-to-Have Features](#nice-to-have-features)
10. [Deliverables](#deliverables)
11. [Environment & Setup](#environment--setup)

---

## Overview

Users upload an Excel (`.xlsx`) file, select which columns should be anonymized, and receive a new spreadsheet where every selected cell has been replaced by a realistic but non-identifying value — generated entirely on-device by a local Ollama model.

The output file must be structurally identical to the input: same sheet names, same row count, same column headers, same formatting. Only the selected cell values change.

---

## Anonymization Examples

| Category | Original | Anonymized |
|---|---|---|
| Full name | John Smith | Michael Brown |
| Street address | 22 Park Street | 41 Maple Avenue |
| Company name | ABC Corporation | XYZ Solutions |
| Email | john.smith@acme.com | m.brown@xyzgroup.com |
| Phone | +1 (212) 555-0134 | +1 (415) 555-0287 |

---

## Technology Stack

| Layer | Technology |
|---|---|
| **Frontend** | React, TypeScript, Tailwind CSS (or Material UI) |
| **Backend** | Node.js, Express.js, TypeScript |
| **Excel Processing** | ExcelJS |
| **Local AI** | Ollama — model `qwen2.5:3b` |
| **Communication** | REST API (JSON) |

---

## Core Features

### 1. File Upload

- Accept `.xlsx` file uploads via drag-and-drop or file picker.
- Parse and display the uploaded spreadsheet in a scrollable, paginated table.
- Show file metadata: name, size, sheet count, row count.

### 2. Column Selection

After upload, the user can:

- View all column names detected in the spreadsheet.
- Toggle one or more columns for anonymization.
- Leave unselected columns completely unchanged (including formulas).
- See a preview of the data in each column to aid selection.

### 3. AI Anonymization

- Send selected cell values in batches to the local Ollama REST API.
- Receive JSON-mapped replacements and apply them back to the spreadsheet.
- Cache repeated values so that the same input always produces the same pseudonym within a session (consistency across rows).
- Preserve empty cells — do not replace blank values.
- Skip formula cells in unselected columns; flag formula cells in selected columns.

### 4. Side-by-Side Output Preview

Display two synchronized tables:

- **Left panel:** Original data.
- **Right panel:** Anonymized data.
- Changed cells are highlighted (e.g., soft yellow background).
- Rows are locked in sync during vertical scrolling.

### 5. Download

- Export the anonymized file as `.xlsx`.
- The downloaded file must have:
  - Identical sheet names.
  - Identical row and column count.
  - Identical column headers.
  - Preserved cell formatting (font, borders, number formats) where technically possible via ExcelJS.
  - Only the selected cell values replaced.
- Optional: also offer CSV export.

---

## AI Anonymization Requirements

### Model

- **Provider:** Ollama (local, no external API calls).
- **Model:** `qwen2.5:3b`.
- **Endpoint:** `http://localhost:11434/api/generate` (or `/api/chat`).

### Prompt Design

The backend sends a structured prompt instructing the model to return **only strict JSON** — no preamble, no explanation, no markdown fences.

**Example prompt:**

```
Replace each value with a realistic but different equivalent.

Rules:
- Keep the same data type (name → name, address → address, company → company).
- Preserve the original language.
- Preserve approximate length.
- Every replacement must be unique within this batch.
- Do NOT return the original value.
- Do NOT explain anything.
- Return ONLY valid JSON. No backticks, no markdown.

Input:
["John Smith", "Mary Jones", "David Miller"]

Output:
{"John Smith":"Michael Brown","Mary Jones":"Sarah Wilson","David Miller":"Kevin White"}
```

### JSON Validation

- Parse the model's response with `JSON.parse()`.
- If parsing fails, retry the batch up to **3 times** with a clarifying prompt.
- If all retries fail, mark affected cells as `[ANONYMIZATION_FAILED]` and continue processing remaining batches.

### Batching Strategy

- Group cells into batches of **20–50 values** per request to balance throughput and model accuracy.
- Process batches **concurrently** where Ollama throughput allows (configurable concurrency limit, default: 2).
- Maintain a **value cache** (`Map<string, string>`) keyed on original value to ensure identical inputs always produce the same output within a session.

---

## Functional Requirements

| # | Requirement |
|---|---|
| F-01 | Users can select which columns are anonymized before processing begins. |
| F-02 | Unselected columns are never modified. |
| F-03 | Empty cells are preserved as-is. |
| F-04 | Repeated values receive the same pseudonym (session-level cache). |
| F-05 | Processing progress is shown via a progress bar (per-batch and overall). |
| F-06 | Users can cancel an in-progress anonymization job. |
| F-07 | Errors are surfaced per-batch with a clear message and retry option. |
| F-08 | The output file is downloadable immediately after processing. |
| F-09 | The application handles files with multiple sheets. |
| F-10 | The application handles files with thousands of rows without freezing the UI. |

---

## Non-Functional Requirements

| Category | Requirement |
|---|---|
| **Performance** | Files up to 10,000 rows should complete within a reasonable time given local model speed. Batch processing must not block the UI thread. |
| **Responsiveness** | The UI must be fully functional on screens from 375 px (mobile) to 1920 px (desktop). |
| **Accessibility** | Interactive elements must have ARIA labels. Colour contrast must meet WCAG AA. |
| **Error Handling** | All API errors, JSON parse failures, and file read errors must be caught and shown to the user in plain language. |
| **Dark Mode** | Full dark/light mode support, following the system preference by default with a manual toggle. |
| **Security** | All processing is local. No data leaves the user's machine. The backend must not forward data to any external service. |
| **Code Quality** | TypeScript strict mode throughout. ESLint + Prettier enforced. All public functions documented with JSDoc. |

---

## API Design

### `POST /api/upload`

Upload and parse an Excel file.

**Request:** `multipart/form-data` with field `file`.

**Response:**

```json
{
  "fileId": "abc123",
  "sheets": [
    {
      "name": "Sheet1",
      "rowCount": 500,
      "columns": ["ID", "Customer Name", "Address", "Company", "Revenue"]
    }
  ]
}
```

---

### `POST /api/anonymize`

Start an anonymization job.

**Request:**

```json
{
  "fileId": "abc123",
  "sheet": "Sheet1",
  "columns": ["Customer Name", "Address", "Company"]
}
```

**Response (streaming or polling):**

```json
{
  "jobId": "job456",
  "status": "processing",
  "progress": { "completed": 120, "total": 500 }
}
```

---

### `GET /api/jobs/:jobId`

Poll job status and retrieve results when complete.

---

### `DELETE /api/jobs/:jobId`

Cancel a running job.

---

### `GET /api/download/:jobId`

Download the anonymized `.xlsx` file.

---

## Nice-to-Have Features

These are optional enhancements to implement after the core is complete, in priority order:

1. **Value cache persistence** — Optionally save the anonymization map to a JSON file so the same pseudonyms are reused across sessions.
2. **Undo / restore** — Allow reverting individual columns back to original values before downloading.
3. **Anonymization history** — Log past jobs (file name, columns anonymized, timestamp) in local storage.
4. **CSV export** — Offer `.csv` as an alternative download format alongside `.xlsx`.
5. **Multi-file processing** — Queue and process multiple uploaded files in sequence.
6. **Preview before download** — Show a diff view of original vs. anonymized before committing to download.
7. **Drag-and-drop upload** — Full drag-and-drop zone with visual feedback.
8. **Configurable batch size** — Let power users tune batch size and concurrency from a settings panel.
9. **Column type hints** — Let the user label a column as "Name", "Address", "Email", etc., to give the AI more precise context.
10. **Dark mode toggle** — Persistent user preference stored in local storage.

---

## Deliverables

The final submission must include:

- **`/client`** — React + TypeScript frontend (Vite or Create React App).
- **`/server`** — Express + TypeScript backend.
- **`/shared`** — Shared TypeScript types used by both client and server.
- **`README.md`** — Setup instructions, environment variable reference, and usage guide.
- **`.env.example`** — Template for all required environment variables.
- **`docker-compose.yml`** *(optional but recommended)* — One-command local startup.

### README must cover

- Prerequisites (Node.js version, Ollama installation, model pull command).
- How to install dependencies and start the development servers.
- How to configure the Ollama endpoint and model name via environment variables.
- How to build for production.
- Known limitations and troubleshooting tips.

---

## Environment & Setup

### Prerequisites

```bash
# Install Ollama
brew install ollama        # macOS
# or follow https://ollama.com/download for Linux/Windows

# Pull the required model
ollama pull qwen2.5:3b

# Verify Ollama is running
curl http://localhost:11434/api/tags
```

### Environment Variables

```env
# Server
PORT=3001
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=qwen2.5:3b
OLLAMA_BATCH_SIZE=30
OLLAMA_CONCURRENCY=2
UPLOAD_DIR=./uploads
MAX_FILE_SIZE_MB=50

# Client
VITE_API_BASE_URL=http://localhost:3001
```

### Quick Start

```bash
# Install all dependencies
npm install

# Start backend
cd server && npm run dev

# Start frontend (new terminal)
cd client && npm run dev
```

---

*Last updated: June 2026*
