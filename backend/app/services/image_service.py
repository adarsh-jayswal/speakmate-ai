from pathlib import Path
from typing import Tuple

from fastapi import HTTPException, UploadFile, status
from google.genai import types

from app.core.config import get_settings

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_MIME_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}


def _detect_image_mime(data: bytes) -> str | None:
    """Verify image signature from magic bytes rather than trusting headers alone."""
    if len(data) < 12:
        return None
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


async def validate_image_to_part(upload: UploadFile) -> Tuple[types.Part, str, int]:
    """Validate uploaded image in memory and convert directly to a Gemini Part.

    Avoids writing uploaded user images to disk.
    """
    settings = get_settings()
    max_bytes = settings.MAX_IMAGE_UPLOAD_BYTES

    filename = (upload.filename or "").strip()
    ext = Path(filename).suffix.lower() if filename else ""
    if ext and ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file extension. Please upload a JPG, JPEG, PNG, or WEBP image.",
        )

    content_type = (upload.content_type or "").lower().split(";")[0].strip()
    if content_type and content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image format. Allowed formats: JPG, JPEG, PNG, WEBP.",
        )

    # Read up to max_bytes + 1 to detect oversized files safely without unbounded memory use
    raw = await upload.read(max_bytes + 1)
    await upload.close()

    if not raw:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty. Please choose a valid JPG, PNG, or WEBP image.",
        )

    if len(raw) > max_bytes:
        max_mb = round(max_bytes / (1024 * 1024), 1)
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Image file is too large. Maximum allowed size is {max_mb} MB.",
        )

    detected_mime = _detect_image_mime(raw)
    if detected_mime is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or corrupted image file. Only genuine JPG, JPEG, PNG, and WEBP images are supported.",
        )

    part = types.Part.from_bytes(data=raw, mime_type=detected_mime)
    return part, detected_mime, len(raw)
