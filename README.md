# DocFlow — Async Document Processing Workflow System

> **Full-stack production-grade async document processing application** built with FastAPI, Celery, Redis Pub/Sub, PostgreSQL, and React/TypeScript.

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         Browser (React)                         │
│  Upload Page · Dashboard · Detail · Review · Export             │
│                    ↕ HTTP (Axios)   ↕ WebSocket                 │
└────────────────────┬───────────────────┬────────────────────────┘
                     │                   │
          ┌──────────▼──────────┐    ┌───▼──────────────────┐
          │   FastAPI Backend   │    │  WebSocket Handler   │
          │  /api/v1/*          │    │  /ws/progress/{id}   │
          │  Pydantic schemas   │    │  Redis Pub/Sub sub    │
          │  Service layer      │    └──────────┬───────────┘
          └──────────┬──────────┘               │
                     │                          │
          ┌──────────▼──────────┐    ┌──────────▼───────────┐
          │     PostgreSQL      │    │        Redis          │
          │  documents table    │    │  Celery broker        │
          │  processing_jobs    │◄───┤  Pub/Sub channels     │
          └─────────────────────┘    └──────────┬───────────┘
                                                │
                                     ┌──────────▼───────────┐
                                     │   Celery Worker       │
                                     │  process_document()   │
                                     │  7-stage pipeline     │
                                     │  → publishes events   │
                                     └──────────────────────┘
```

### Processing Pipeline (7 Stages)

| Stage | Label | Progress |
|-------|-------|----------|
| 1 | `document_received` | 5% |
| 2 | `parsing_started` | 20% |
| 3 | `parsing_completed` | 40% |
| 4 | `extraction_started` | 55% |
| 5 | `extraction_completed` | 75% |
| 6 | `final_result_stored` | 90% |
| 7 | `job_completed` | 100% |

At each stage the worker:
1. Updates `processing_jobs` row in PostgreSQL
2. Publishes a JSON progress event to Redis channel `job_progress:{job_id}`
3. The FastAPI WebSocket handler subscribes and forwards events to the browser

---

## 🛠️ Technology Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + TypeScript + Vite |
| Routing | React Router v6 |
| HTTP Client | Axios |
| Backend | Python 3.11 + FastAPI |
| ORM | SQLAlchemy 2.0 |
| Schemas | Pydantic v2 |
| Database | PostgreSQL 15 |
| Task Queue | Celery 5 |
| Broker + Pub/Sub | Redis 7 |
| Real-time | FastAPI WebSocket + Redis asyncio subscriber |
| Containerisation | Docker + Docker Compose |

---

## 🚀 Quick Start

### Option A — Docker Compose (Recommended)

```bash
git clone <repo-url>
cd async-document-processing-system
docker compose up --build
```

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:8000/api/v1
- **Swagger Docs**: http://localhost:8000/api/docs

### Option B — Local Development

**Prerequisites:** Python 3.11+, Node 20+, PostgreSQL 15, Redis 7

#### Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate          # Windows
# source venv/bin/activate     # macOS/Linux

pip install -r requirements.txt

# Copy and edit environment
copy .env.example .env

# Start FastAPI
uvicorn app.main:app --reload --port 8000

# In a separate terminal — start Celery worker
celery -A app.workers.celery_app worker -Q document_processing --loglevel=info
```

#### Frontend

```bash
cd frontend
npm install
npm run dev
# Vite dev server: http://localhost:5173
```

---

## 📁 Project Structure

```
async-document-processing-system/
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI application factory
│   │   ├── core/
│   │   │   ├── config.py            # Pydantic settings
│   │   │   ├── database.py          # SQLAlchemy engine + session
│   │   │   └── redis_client.py      # Redis client + channel utils
│   │   ├── models/
│   │   │   ├── document.py          # Document ORM model
│   │   │   └── job.py               # ProcessingJob ORM model
│   │   ├── schemas/
│   │   │   └── schemas.py           # Pydantic request/response schemas
│   │   ├── services/
│   │   │   ├── upload_service.py    # File save + Celery dispatch
│   │   │   ├── document_service.py  # List, detail, review, finalize, retry
│   │   │   └── export_service.py    # JSON + CSV export
│   │   ├── workers/
│   │   │   ├── celery_app.py        # Celery configuration
│   │   │   └── document_processor.py # 7-stage async task
│   │   ├── api/routes/
│   │   │   ├── documents.py         # REST API routes
│   │   │   └── websocket.py         # WebSocket route
│   │   └── websocket/
│   │       └── manager.py           # WS connection manager + Redis sub
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env
├── frontend/
│   ├── src/
│   │   ├── App.tsx                  # Router + Navbar
│   │   ├── index.css                # Global design system
│   │   ├── pages/
│   │   │   ├── UploadPage.tsx
│   │   │   ├── DashboardPage.tsx
│   │   │   └── DocumentDetailPage.tsx
│   │   ├── components/
│   │   │   ├── FileUploader.tsx
│   │   │   ├── ProgressBar.tsx
│   │   │   ├── StatusBadge.tsx
│   │   │   ├── SearchFilterBar.tsx
│   │   │   ├── JobTable.tsx
│   │   │   └── ReviewForm.tsx
│   │   ├── services/
│   │   │   └── documentService.ts
│   │   ├── lib/
│   │   │   └── api.ts               # Axios client + WS URL helper
│   │   └── types/
│   │       └── index.ts             # Full TypeScript types
│   ├── Dockerfile
│   ├── nginx.conf
│   └── .env
└── docker-compose.yml
```

---

## 📡 API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/upload` | Upload one or more files |
| `GET` | `/api/v1/documents` | List documents (paginated, searchable, filterable) |
| `GET` | `/api/v1/documents/{id}` | Document detail with job info |
| `PUT` | `/api/v1/documents/{id}/review` | Edit extracted fields |
| `POST` | `/api/v1/documents/{id}/finalize` | Finalize a reviewed document |
| `POST` | `/api/v1/jobs/{id}/retry` | Retry a failed job |
| `GET` | `/api/v1/export/json/{id}` | Export finalized doc as JSON |
| `GET` | `/api/v1/export/csv/{id}` | Export finalized doc as CSV |
| `WS` | `/ws/progress/{job_id}` | Real-time progress stream |

### Progress Event Schema (WebSocket)

```json
{
  "job_id": "uuid",
  "status": "PROCESSING",
  "current_stage": "extraction_started",
  "progress_percentage": 55,
  "timestamp": "2026-05-02T10:00:00Z"
}
```

---

## ⚙️ Environment Variables

### Backend (`.env`)

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `postgresql://...` | PostgreSQL connection string |
| `REDIS_HOST` | `localhost` | Redis hostname |
| `REDIS_PORT` | `6379` | Redis port |
| `UPLOAD_DIR` | `uploads` | File storage directory |

### Frontend (`.env`)

| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_API_BASE_URL` | `http://localhost:8000/api/v1` | Backend base URL |
| `VITE_WS_HOST` | `localhost:8000` | WebSocket host |

---

## 🎯 Key Design Decisions

### Why Celery + Redis Pub/Sub?
Documents are processed entirely inside Celery workers — never inside the HTTP request handler. This keeps the API responsive and enables horizontal scaling of workers independently of the API layer.

### Why Redis Pub/Sub over polling?
Each Celery worker publishes per-stage events to a dedicated Redis channel. The FastAPI WebSocket handler subscribes using `redis.asyncio` and forwards events to browser clients with sub-second latency — far more efficient than database polling.

### Service Layer Separation
Business logic lives in `services/`, not in route handlers. Routes are thin — they validate input, call a service, and return the response. This makes the services independently testable.

---

## ⚠️ Assumptions & Limitations

- Processing logic is **simulated** with realistic time delays. In production, replace `_simulate_parse()` and `_simulate_extraction()` with real OCR/NLP pipelines.
- File storage is **local disk** (`uploads/`). Replace with S3 or GCS for production.
- No authentication is implemented. Add OAuth2/JWT in production.
- WebSocket connections are per-job-id. If the job completes before the client connects, the client should fall back to polling the REST API (the frontend does this via `fetchDoc()` after WS close).
- Max file size is 50 MB.

---

## 🤖 AI Disclosure

AI tools (Claude / Gemini) were used to assist with code generation, architecture planning, and documentation during development of this project. All code was reviewed, understood, and validated by the author.

---

## 📄 License

MIT