# SpeakMate AI — Your Personal Multilingual Language Teacher

SpeakMate AI is a full-stack, mobile-responsive multilingual language learning platform designed for school students, college learners, kids, and working professionals. It helps learners study **English, Japanese, French, and German** with simple explanations in **Hindi, English, and Hinglish**.

---

## Key Features

- **Multilingual Learning Workspace (`English`, `Japanese`, `French`, `German`):**
  - Persistent language selection across 19 responsive screens and isolated per-language learning progress.
  - **Learn From Zero:** Structured foundation modules (Alphabet/Hiragana/Katakana/Accents/Umlauts, Phonics, Vocabulary, Sentences) with text-to-speech playback.
  - **Grammar & Vocabulary:** Interactive topic quizzes and flashcard decks with Hindi + English meanings.
  - **Daily Practice:** Language-specific daily speaking challenges, word/sentence of the day, and quick quizzes.
- **Gemini AI Learning Assistants (`Google GenAI SDK`):**
  - **AI Speaking Partner:** Context-aware topic conversations, grammar feedback, Hindi meanings toggle, Web Speech API live speech recognition, and a `MediaRecorder` + `/api/v1/ai/transcribe-audio` audio fallback.
  - **Ask AI Teacher:** Multimodal Q&A supporting text and study/textbook image uploads (`JPG`, `JPEG`, `PNG`, `WEBP`).
  - **Multilingual Translator:** Context-rich translations with script, pronunciation/Romaji, word-by-word breakdowns, grammar notes, and alternatives.
  - **Homework Assistant & Writing Reviewer:** Step-by-step homework explanations (text + photo upload) and essay/email grammar feedback.
- **Family Profiles, Streaks & Child Privacy:**
  - Multi-profile management per account with active profile switching, accurate consecutive-day streak tracking, persistent `kid_safe_mode` content guardrails, JSON account data export, and permanent account deletion.
- **Production Security & Reliability:**
  - `HttpOnly`, `SameSite`, `Secure` cookie JWT sessions with `token_version` revocation and double-submit `X-CSRF-Token` verification.
  - Hashed single-use expiring tokens for email verification and password reset flows.
  - Redis sorted-set distributed rate limiting (with in-memory local development fallback), security headers, `TrustedHostMiddleware`, structured JSON logging with secret redaction, `/health` & `/health/ready` checks, and automated SQLite/PostgreSQL backup & restore verification.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite 7, React Router 7, Tailwind CSS, Web Speech API, MediaRecorder API |
| **Backend** | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic |
| **Database & Cache** | SQLite (local default), PostgreSQL 16 (`psycopg`), Redis 7 (`redis-py`) |
| **AI & Media** | Google GenAI SDK (`gemini-3.5-flash-lite` + `gemini-3.5-flash` fallback) |
| **Testing & CI/CD** | Pytest, HTTPX, GitHub Actions, Docker & Docker Compose |

---

## Project Structure

```text
SpeakMate AI/
├── .github/workflows/ci.yml        # Automated CI: backend tests, migrations, npm audit, build
├── src/                            # React + Vite frontend
│   ├── assets/                     # Optimized WebP avatars and illustrations
│   ├── components/                 # Reusable UI, navigation, ErrorBoundary, ProtectedRoute
│   ├── context/                    # AuthContext, LanguageContext, LearningContext
│   ├── data/                       # Multilingual curriculum & navigation config
│   ├── layouts/                    # AppShell & AuthLayout
│   ├── pages/                      # 19 lazy-loaded routes (auth, dashboard, general, learning)
│   ├── services/                   # Cookie/CSRF Fetch client & domain API wrappers
│   └── utils/                      # Image validation & Web Speech / MediaRecorder helpers
├── backend/                        # FastAPI backend
│   ├── alembic/                    # Database schema migrations (0001 -> 0003)
│   ├── app/
│   │   ├── core/                   # Config validation, JWT/bcrypt, CSRF, logging, exceptions
│   │   ├── models/                 # SQLAlchemy ORM models
│   │   ├── routers/                # /api/v1/auth, /profiles, /progress, /ai endpoints
│   │   ├── schemas/                # Pydantic request/response schemas
│   │   └── services/               # Gemini, audio, image, SMTP email, Redis rate limiter, progress
│   ├── scripts/                    # backup_database.py & migrate_sqlite_to_postgres.py
│   ├── tests/                      # Automated Pytest suites
│   ├── Dockerfile
│   ├── .env.example
│   └── .env.production.example
├── docker-compose.production.yml   # Local/staging stack (PostgreSQL + Redis + Mailpit + Backend)
├── vercel.json                     # SPA routing & security headers template
├── .env.example
└── package.json
```

---

## Local Setup & Running Locally

### Prerequisites
- Node.js 18+ (recommended Node 20)
- Python 3.11+ (recommended Python 3.12)
- A Google Gemini API key configured server-side in `backend/.env`

### 1. Run the FastAPI Backend

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1    # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env        # macOS/Linux: cp .env.example .env
```

Edit `backend/.env` and set your own local values:
- `GEMINI_API_KEY=<your-gemini-api-key>`
- Optional: `SECRET_KEY`, `DATABASE_URL` (defaults to `sqlite:///./speakmate.db`), `REDIS_URL`, `SMTP_HOST`

Apply database migrations and start Uvicorn:

```powershell
alembic upgrade head
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- **Swagger UI:** `http://localhost:8000/docs`
- **Health Check:** `http://localhost:8000/health` & `http://localhost:8000/health/ready`
- **Local Dev Email Outbox (when `SMTP_HOST` is blank in development):** `GET /api/v1/auth/dev-outbox`

### 2. Run the React Frontend

From the project root:

```powershell
npm install
copy .env.example .env        # macOS/Linux: cp .env.example .env
npm run dev
```

Open `http://localhost:5173`.

---

## Environment Configuration

Never commit `.env`, `backend/.env`, `backend/.env.docker`, `.env.production`, database files, or backups.

- **Frontend (`.env.example`):**
  - `VITE_API_BASE_URL` — Backend origin for local dev (`http://localhost:8000`); leave blank on Vercel to route `/api/:path*` same-origin through `vercel.json`
- **Backend (`backend/.env.example` & `backend/.env.production.example`):**
  - `ENVIRONMENT` (`development` | `production`), `SECRET_KEY` (32+ chars enforced in production)
  - `DATABASE_URL` (`sqlite:///./speakmate.db` locally; `postgres://`/`postgresql://` URLs normalize automatically to `postgresql+psycopg://` for Neon PostgreSQL)
  - `REDIS_URL` (`rediss://...` for Upstash TLS Redis; optional locally with in-memory fallback), `REDIS_CONNECT_TIMEOUT_SECONDS`, `REDIS_SOCKET_TIMEOUT_SECONDS`
  - `CORS_ORIGINS`, `FRONTEND_APP_URL`, `ALLOWED_HOSTS`, `COOKIE_SECURE`, `COOKIE_SAMESITE` (`lax` with Vercel `/api` proxy), `COOKIE_DOMAIN`
  - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL`, `SMTP_USE_TLS`, `SMTP_USE_SSL` (Brevo SMTP relay with verified sender)
  - `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL` (server-side only; never set in `VITE_*`)

### Cloud Deployment Architecture (Vercel + Render + Neon + Upstash + Brevo)

- **Vercel (Frontend):** Builds Vite (`npm run build`) and proxies `/api/:path*` to the Render FastAPI backend via [`vercel.json`](vercel.json) before the SPA fallback rewrite, keeping `HttpOnly` auth cookies and CSRF cookies first-party same-origin. Update the Render destination hostname in `vercel.json` if your Render service uses a different URL.
- **Render (Backend):** Builds [`backend/Dockerfile`](backend/Dockerfile), runs `alembic upgrade head`, exposes `/health` and `/health/ready`, and listens on `${PORT:-8000}` with proxy headers enabled.
- **Neon / Upstash / Brevo / Gemini:** Configure via Render environment variables (`backend/.env.production.example`); keep SQLite local development untouched.

---

## API Overview

| Domain | Endpoints |
| --- | --- |
| **Auth & Account** | `GET /api/v1/auth/csrf`, `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `POST /api/v1/auth/logout`, `POST /api/v1/auth/verify-email`, `POST /api/v1/auth/resend-verification`, `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password`, `GET /api/v1/auth/export`, `DELETE /api/v1/auth/me` |
| **Learner Profiles** | `POST /api/v1/profiles`, `GET /api/v1/profiles`, `GET /api/v1/profiles/{id}`, `PATCH /api/v1/profiles/{id}`, `DELETE /api/v1/profiles/{id}`, `POST /api/v1/profiles/{id}/activate` |
| **Progress** | `POST /api/v1/progress/lessons`, `POST /api/v1/progress/quizzes`, `POST /api/v1/progress/daily-activity`, `GET /api/v1/progress/{learner_profile_id}` |
| **AI Services** | `POST /api/v1/ai/ask-teacher`, `POST /api/v1/ai/ask-teacher-image`, `POST /api/v1/ai/speaking-partner`, `POST /api/v1/ai/transcribe-audio`, `POST /api/v1/ai/translate`, `POST /api/v1/ai/homework`, `POST /api/v1/ai/homework-image`, `POST /api/v1/ai/writing-review` |
| **Operations** | `GET /health`, `GET /health/ready` |

---

## Testing & Verification

```powershell
# Backend automated suite (from backend/)
python -m pytest -v

# Database backup & restore integrity check (from backend/)
python scripts/backup_database.py --verify --keep 5

# Frontend dependency audit & production build (from project root)
npm audit
npm run build
```
