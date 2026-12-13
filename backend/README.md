# SpeakMate AI — FastAPI Backend

Python + FastAPI REST backend for **SpeakMate AI**, featuring SQLAlchemy ORM (SQLite by default, PostgreSQL-ready), bcrypt password hashing, JWT authentication with logout token invalidation, family learner profiles, and learning progress tracking.

## Project Structure

```text
backend/
├── app/
│   ├── core/
│   │   ├── config.py          # Environment settings (.env)
│   │   ├── dependencies.py    # JWT Bearer guard & current-user resolver
│   │   └── security.py        # bcrypt hashing & PyJWT encode/decode
│   ├── models/
│   │   ├── user.py            # User & RevokedToken tables
│   │   ├── learner_profile.py # LearnerProfile table
│   │   └── progress.py        # LearningProgress, DailyActivity, QuizResult tables
│   ├── schemas/               # Pydantic v2 request & response schemas
│   ├── services/              # Business logic layer
│   ├── routers/               # FastAPI route handlers (/api/v1/*)
│   ├── database.py            # SQLAlchemy engine & session management
│   └── main.py                # FastAPI app, CORS, Swagger, lifespan init
├── tests/
│   └── test_api.py            # Pytest end-to-end API & DB tests
├── .env.example
├── requirements.txt
└── README.md
```

## Setup Instructions

1. Navigate into `backend/`:
   ```bash
   cd backend
   ```
2. Create and activate a virtual environment:
   ```bash
   python -m venv .venv
   # Windows PowerShell:
   .venv\Scripts\Activate.ps1
   # macOS/Linux:
   source .venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Configure environment variables:
   ```bash
   copy .env.example .env   # Windows
   # cp .env.example .env   # macOS/Linux
   ```
   Update `SECRET_KEY` and `DATABASE_URL` in `.env` as needed. To migrate to PostgreSQL later, change `DATABASE_URL` to a PostgreSQL connection string (e.g. `postgresql+psycopg://user:pass@localhost:5432/speakmate_ai`) and install `psycopg[binary]`.

## Running the Backend

```bash
uvicorn app.main:app --reload --port 8000
```

- **Swagger UI:** http://localhost:8000/docs
- **ReDoc:** http://localhost:8000/redoc
- **Health Check:** http://localhost:8000/health

## Running Tests

```bash
pytest -v
```
