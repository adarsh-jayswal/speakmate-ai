"""Automated database backup, integrity verification, and retention tool for SpeakMate AI.

Supports:
  - SQLite online hot backups (`sqlite3.Connection.backup`) + temp-DB restore verification (`PRAGMA integrity_check`).
  - PostgreSQL logical custom-format backups (`pg_dump -Fc`) + manifest/restore verification (`pg_restore`).

Usage examples:
  python scripts/backup_database.py --verify
  python scripts/backup_database.py --database-url sqlite:///./speakmate.db --keep 7 --verify
  python scripts/backup_database.py --database-url postgresql+psycopg://... --verify
"""
import argparse
from datetime import datetime, timezone
import hashlib
import os
from pathlib import Path
import shutil
import sqlite3
import subprocess
import sys
import tempfile

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import get_settings, normalize_database_url  # noqa: E402


def _resolve_sqlite_path(database_url: str) -> Path:
    raw = database_url.replace("sqlite:///", "", 1)
    p = Path(raw)
    if not p.is_absolute():
        p = (BACKEND_ROOT / p).resolve()
    return p


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def backup_sqlite(database_url: str, output_dir: Path, verify: bool = True) -> dict:
    src_path = _resolve_sqlite_path(database_url)
    if not src_path.exists():
        raise FileNotFoundError(f"SQLite database not found: {src_path}")

    output_dir.mkdir(parents=True, exist_ok=True)
    ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    backup_path = output_dir / f"speakmate_sqlite_{ts}.db"

    src_conn = sqlite3.connect(str(src_path))
    dst_conn = sqlite3.connect(str(backup_path))
    try:
        src_conn.backup(dst_conn)
    finally:
        dst_conn.close()
        src_conn.close()

    checksum = _sha256_file(backup_path)
    checksum_path = backup_path.with_suffix(".db.sha256")
    checksum_path.write_text(f"{checksum}  {backup_path.name}\n", encoding="utf-8")

    verified = False
    tables_checked = []
    if verify:
        verified, tables_checked = verify_sqlite_backup(backup_path, checksum)

    return {
        "dialect": "sqlite",
        "backup_path": str(backup_path),
        "checksum_path": str(checksum_path),
        "size_bytes": backup_path.stat().st_size,
        "sha256": checksum,
        "verified": verified,
        "tables": tables_checked,
    }


def verify_sqlite_backup(backup_path: Path, expected_sha256: str | None = None) -> tuple[bool, list[str]]:
    """Copy backup to an isolated temp path, check SHA-256, PRAGMA integrity_check, and schema."""
    if not backup_path.exists():
        raise FileNotFoundError(f"Backup file not found: {backup_path}")
    if expected_sha256 and _sha256_file(backup_path) != expected_sha256:
        raise RuntimeError("Backup SHA-256 checksum mismatch.")

    tmp_dir = Path(tempfile.mkdtemp(prefix="speakmate_restore_verify_"))
    try:
        restored_path = tmp_dir / backup_path.name
        shutil.copy2(backup_path, restored_path)
        conn = sqlite3.connect(str(restored_path))
        try:
            integrity = conn.execute("PRAGMA integrity_check").fetchone()
            if not integrity or integrity[0].lower() != "ok":
                raise RuntimeError(f"SQLite integrity_check failed: {integrity}")
            rows = conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
            ).fetchall()
            tables = [r[0] for r in rows]
            required = {"users", "learner_profiles", "learning_progress"}
            missing = required - set(tables)
            if missing:
                raise RuntimeError(f"Restored backup missing required tables: {sorted(missing)}")
            return True, tables
        finally:
            conn.close()
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


def backup_postgresql(database_url: str, output_dir: Path, verify: bool = True) -> dict:
    pg_dump = shutil.which("pg_dump")
    pg_restore = shutil.which("pg_restore")
    if not pg_dump:
        raise RuntimeError(
            "pg_dump is not installed on this host. Install postgresql-client or run backups via Docker/managed Postgres."
        )

    output_dir.mkdir(parents=True, exist_ok=True)
    ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    backup_path = output_dir / f"speakmate_pg_{ts}.dump"

    # Convert SQLAlchemy driver prefix to libpq URI without printing secrets
    libpq_url = normalize_database_url(database_url).replace("postgresql+psycopg://", "postgresql://", 1)
    env = os.environ.copy()
    subprocess.run(
        [pg_dump, "--format=custom", "--no-owner", "--file", str(backup_path), libpq_url],
        check=True,
        env=env,
        capture_output=True,
        text=True,
    )

    checksum = _sha256_file(backup_path)
    checksum_path = backup_path.with_suffix(".dump.sha256")
    checksum_path.write_text(f"{checksum}  {backup_path.name}\n", encoding="utf-8")

    verified = False
    tables: list[str] = []
    if verify:
        if not pg_restore:
            raise RuntimeError("pg_restore is required to verify PostgreSQL custom dump archive.")
        proc = subprocess.run(
            [pg_restore, "--list", str(backup_path)],
            check=True,
            capture_output=True,
            text=True,
        )
        lines = [line for line in proc.stdout.splitlines() if " TABLE DATA " in line or " TABLE " in line]
        tables = lines
        verified = len(lines) > 0

    return {
        "dialect": "postgresql",
        "backup_path": str(backup_path),
        "checksum_path": str(checksum_path),
        "size_bytes": backup_path.stat().st_size,
        "sha256": checksum,
        "verified": verified,
        "tables": tables,
    }


def prune_old_backups(output_dir: Path, keep: int) -> int:
    if keep <= 0 or not output_dir.exists():
        return 0
    backups = sorted(
        [
            p
            for p in output_dir.iterdir()
            if p.is_file() and (p.suffix in {".db", ".dump"}) and p.name.startswith("speakmate_")
        ],
        key=lambda p: p.stat().st_mtime,
        reverse=True,
    )
    removed = 0
    for old in backups[keep:]:
        old.unlink(missing_ok=True)
        sha = Path(f"{old}.sha256")
        sha.unlink(missing_ok=True)
        removed += 1
    return removed


def run_backup(database_url: str, output_dir: Path, verify: bool = True, keep: int = 10) -> dict:
    if database_url.startswith("sqlite"):
        result = backup_sqlite(database_url, output_dir, verify=verify)
    elif database_url.startswith("postgresql"):
        result = backup_postgresql(database_url, output_dir, verify=verify)
    else:
        raise ValueError("Unsupported DATABASE_URL dialect for backup.")

    result["pruned"] = prune_old_backups(output_dir, keep=keep)
    return result


def main() -> None:
    settings = get_settings()
    parser = argparse.ArgumentParser(description="Automated backup and recovery check for SpeakMate AI.")
    parser.add_argument("--database-url", default=settings.DATABASE_URL)
    parser.add_argument("--output-dir", default=str(BACKEND_ROOT / "backups"))
    parser.add_argument("--keep", type=int, default=10)
    parser.add_argument("--verify", action="store_true", default=True)
    parser.add_argument("--no-verify", action="store_false", dest="verify")
    args = parser.parse_args()

    res = run_backup(
        database_url=args.database_url,
        output_dir=Path(args.output_dir),
        verify=args.verify,
        keep=args.keep,
    )
    print(
        f"BACKUP_OK dialect={res['dialect']} file={Path(res['backup_path']).name} "
        f"bytes={res['size_bytes']} verified={res['verified']} pruned={res['pruned']}"
    )


if __name__ == "__main__":
    main()
