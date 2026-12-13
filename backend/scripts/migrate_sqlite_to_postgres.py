"""Safe, idempotent-checked SQLite-to-PostgreSQL data migration script.

Usage:
    1. Run Alembic migrations against the target PostgreSQL database first:
       DATABASE_URL="postgresql+psycopg://user:pass@host:5432/speakmate_ai" alembic upgrade head
    2. Copy data safely (aborts if target already contains rows):
       python scripts/migrate_sqlite_to_postgres.py \
           --source "sqlite:///./speakmate.db" \
           --target "postgresql+psycopg://user:pass@host:5432/speakmate_ai"
"""
import argparse
import sys
from pathlib import Path

from sqlalchemy import create_engine, inspect, select, text
from sqlalchemy.orm import Session

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

import app.models  # noqa: E402, F401
from app.core.config import normalize_database_url  # noqa: E402
from app.models.learner_profile import LearnerProfile  # noqa: E402
from app.models.progress import DailyActivity, LearningProgress, QuizResult  # noqa: E402
from app.models.user import (  # noqa: E402
    EmailVerificationToken,
    PasswordResetToken,
    RevokedToken,
    User,
)

ORDERED_MODELS = [
    User,
    RevokedToken,
    EmailVerificationToken,
    PasswordResetToken,
    LearnerProfile,
    LearningProgress,
    DailyActivity,
    QuizResult,
]


def migrate_database(source_url: str, target_url: str, allow_non_empty: bool = False) -> dict[str, int]:
    source_url = normalize_database_url(source_url)
    target_url = normalize_database_url(target_url)
    if not target_url or target_url.startswith("sqlite"):
        # Still works for SQLite-to-SQLite testing, though primary target is PostgreSQL
        pass

    src_engine = create_engine(source_url)
    dst_engine = create_engine(target_url)

    src_tables = set(inspect(src_engine).get_table_names())
    dst_tables = set(inspect(dst_engine).get_table_names())

    required = {m.__tablename__ for m in ORDERED_MODELS}
    missing_dst = required - dst_tables
    if missing_dst:
        raise RuntimeError(
            f"Target database is missing schema tables {sorted(missing_dst)}. "
            "Run 'alembic upgrade head' against target first."
        )

    copied_counts: dict[str, int] = {}

    with Session(src_engine) as src_db, Session(dst_engine) as dst_db:
        if not allow_non_empty:
            for model in ORDERED_MODELS:
                existing = dst_db.execute(select(model).limit(1)).first()
                if existing is not None:
                    raise RuntimeError(
                        f"Target table '{model.__tablename__}' is not empty. "
                        "Aborting to prevent overwriting or deleting existing user data."
                    )

        for model in ORDERED_MODELS:
            table_name = model.__tablename__
            if table_name not in src_tables:
                copied_counts[table_name] = 0
                continue

            rows = src_db.scalars(select(model).order_by(model.id.asc())).all()
            cols = [c.key for c in model.__table__.columns]
            for row in rows:
                data = {col: getattr(row, col) for col in cols}
                dst_db.add(model(**data))
            dst_db.flush()
            copied_counts[table_name] = len(rows)

        if target_url.startswith("postgresql"):
            for model in ORDERED_MODELS:
                tname = model.__tablename__
                dst_db.execute(
                    text(
                        f"SELECT setval(pg_get_serial_sequence('{tname}', 'id'), "
                        f"COALESCE((SELECT MAX(id) FROM {tname}), 1), true)"
                    )
                )

        dst_db.commit()

    src_engine.dispose()
    dst_engine.dispose()
    return copied_counts


def main() -> None:
    parser = argparse.ArgumentParser(description="Migrate SpeakMate AI SQLite DB to PostgreSQL safely.")
    parser.add_argument("--source", default="sqlite:///./speakmate.db", help="Source SQLAlchemy URL")
    parser.add_argument("--target", required=True, help="Target PostgreSQL SQLAlchemy URL")
    args = parser.parse_args()

    counts = migrate_database(args.source, args.target)
    print("Migration completed safely. Copied row counts:")
    for table_name, count in counts.items():
        print(f"  - {table_name}: {count}")


if __name__ == "__main__":
    main()
