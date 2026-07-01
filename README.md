# Excel Data Anonymizer

> Anonymize sensitive data in Excel spreadsheets using a locally running AI model. All processing happens on your machine — your data never leaves.

## Prerequisites

| Requirement | Version |
|---|---|
| **Python** | 3.10+ |
| **Node.js** | 18+ |
| **Ollama** | Latest |

### Install Ollama

Download from [https://ollama.com/download](https://ollama.com/download), then pull the model:

```bash
ollama pull qwen2.5:3b
```

Verify Ollama is running:

```bash
curl http://localhost:11434/api/tags
```

You should see `qwen2.5:3b` listed in the response.

---

## Quick Start

### 1. Backend (Python / FastAPI)

```bash
cd server

# Create virtual environment (one-time)
python -m venv venv

# Activate venv
# Windows:
.\venv\Scripts\activate
# macOS / Linux:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Start the server
uvicorn src.main:app --reload --port 3001
```

The API will be available at **http://localhost:3001**.  
Interactive docs at **http://localhost:3001/docs**.

### 2. Frontend (React / Vite)

```bash
cd client

# Install dependencies (one-time)
npm install

# Start the dev server
npm run dev
```

The UI will be available at **http://localhost:5173**.

---

## Environment Variables

Copy `.env.example` to `.env` (already done) and adjust as needed:

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | Backend server port |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Ollama API endpoint |
| `OLLAMA_MODEL` | `qwen2.5:3b` | Model name for anonymization |
| `OLLAMA_BATCH_SIZE` | `30` | Values per Ollama request |
| `OLLAMA_CONCURRENCY` | `2` | Max parallel Ollama requests |
| `UPLOAD_DIR` | `./uploads` | Directory for uploaded files |
| `MAX_FILE_SIZE_MB` | `50` | Maximum upload size (MB) |
| `VITE_API_BASE_URL` | `http://localhost:3001` | Backend URL (used by frontend) |

---

## Architecture

```
┌─────────────────┐       REST API        ┌─────────────────┐
│                 │  ◄──────────────────►  │                 │
│   React + Vite  │                        │  FastAPI Server  │
│   (port 5173)   │                        │  (port 3001)     │
│                 │                        │                 │
└─────────────────┘                        └────────┬────────┘
                                                    │
                                           ┌────────▼────────┐
                                           │                 │
                                           │  Ollama (local) │
                                           │  qwen2.5:3b     │
                                           │  (port 11434)   │
                                           │                 │
                                           └─────────────────┘
```

### Workflow

1. **Upload** — User drops an `.xlsx` file. Backend parses it with `openpyxl`.
2. **Select Columns** — User toggles which columns to anonymize.
3. **Processing** — Backend sends cell values in batches to Ollama, caches results.
4. **Review** — Side-by-side comparison. Changed cells are highlighted.
5. **Download** — Anonymized `.xlsx` preserving formatting and structure.

---

## Project Structure

```
Anonymizer/
├── client/              # React + Vite + TypeScript frontend
│   ├── src/
│   │   ├── components/  # UI components
│   │   ├── hooks/       # useTheme, useAnonymize
│   │   └── services/    # API client
│   └── ...
├── server/              # Python + FastAPI backend
│   ├── src/
│   │   ├── routes/      # API endpoints
│   │   ├── services/    # Excel + Ollama logic
│   │   └── models/      # Pydantic schemas
│   ├── venv/            # Python virtual environment
│   └── requirements.txt
├── .env                 # Environment variables
├── .env.example         # Template
└── README.md
```

---

## API Endpoints

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/upload` | Upload and parse an `.xlsx` file |
| `GET` | `/api/files/:id/sheets/:name/data` | Get paginated sheet data |
| `POST` | `/api/anonymize` | Start an anonymization job |
| `GET` | `/api/jobs/:id` | Poll job status + preview |
| `DELETE` | `/api/jobs/:id` | Cancel a running job |
| `GET` | `/api/download/:id` | Download anonymized `.xlsx` |
| `GET` | `/api/health` | Health check + Ollama status |

---

## Known Limitations

- **In-memory storage** — uploaded files and job state are stored in memory. Restarting the server clears all data.
- **Single sheet anonymization** — each job processes one sheet at a time (multi-sheet files are supported; select the sheet before starting).
- **Formatting** — `openpyxl` preserves most formatting (fonts, borders, fills, number formats) but may not retain conditional formatting, charts, or macros.
- **Model accuracy** — the AI may occasionally produce imperfect replacements. Review the side-by-side comparison before downloading.

---

## Troubleshooting

| Issue | Solution |
|---|---|
| "Ollama unavailable" in health check | Make sure Ollama is running: `ollama serve` |
| Model not found | Pull it: `ollama pull qwen2.5:3b` |
| CORS errors in browser | Ensure the backend is running on port 3001 |
| Upload fails with "file too large" | Increase `MAX_FILE_SIZE_MB` in `.env` |
| Slow anonymization | Reduce `OLLAMA_BATCH_SIZE` or increase `OLLAMA_CONCURRENCY` |
