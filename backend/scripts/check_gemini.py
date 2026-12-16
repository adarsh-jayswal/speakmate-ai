"""Safe production diagnostic script for Gemini API connectivity and model availability.

Runs a minimal structured JSON probe across the configured Gemini model chain
without logging or displaying GEMINI_API_KEY or any personal data.

Usage:
    python scripts/check_gemini.py
"""
import json
from pathlib import Path
import sys

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.logging_config import configure_logging  # noqa: E402
from app.services.gemini_service import diagnose_gemini_connectivity  # noqa: E402


def main() -> int:
    configure_logging()
    report = diagnose_gemini_connectivity()
    print(json.dumps(report, indent=2))
    return 0 if report.get("status") in {"connected", "degraded"} else 1


if __name__ == "__main__":
    raise SystemExit(main())
