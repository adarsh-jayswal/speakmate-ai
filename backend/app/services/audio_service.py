from pathlib import Path
from typing import Dict, Tuple

from fastapi import HTTPException, UploadFile, status
from google.genai import types

from app.core.config import get_settings

ALLOWED_AUDIO_EXTENSIONS = {
    ".webm",
    ".ogg",
    ".opus",
    ".mp4",
    ".m4a",
    ".mp3",
    ".wav",
    ".aac",
    ".flac",
}

ALLOWED_AUDIO_MIME_ALIASES: Dict[str, str] = {
    "audio/webm": "audio/webm",
    "video/webm": "audio/webm",  # Chrome MediaRecorder fallback container MIME for WebM Opus
    "audio/ogg": "audio/ogg",
    "application/ogg": "audio/ogg",
    "audio/opus": "audio/ogg",
    "audio/mp4": "audio/mp4",
    "audio/m4a": "audio/mp4",
    "audio/x-m4a": "audio/mp4",
    "audio/mpeg": "audio/mpeg",
    "audio/mp3": "audio/mpeg",
    "audio/wav": "audio/wav",
    "audio/x-wav": "audio/wav",
    "audio/wave": "audio/wav",
    "audio/aac": "audio/aac",
    "audio/flac": "audio/flac",
}

EXT_TO_CANONICAL_MIME: Dict[str, str] = {
    ".webm": "audio/webm",
    ".ogg": "audio/ogg",
    ".opus": "audio/ogg",
    ".mp4": "audio/mp4",
    ".m4a": "audio/mp4",
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".aac": "audio/aac",
    ".flac": "audio/flac",
}


def _strip_mime_params(content_type: str) -> str:
    return (content_type or "").split(";")[0].strip().lower()


def _detect_audio_container(raw: bytes) -> str | None:
    """Detect common audio container/format magic bytes."""
    if len(raw) >= 12 and raw[:4] == b"RIFF" and raw[8:12] == b"WAVE":
        return "audio/wav"
    if len(raw) >= 4 and raw[:4] == b"\x1a\x45\xdf\xa3":
        return "audio/webm"
    if len(raw) >= 4 and raw[:4] == b"OggS":
        return "audio/ogg"
    if len(raw) >= 4 and raw[:4] == b"fLaC":
        return "audio/flac"
    if len(raw) >= 8 and raw[4:8] == b"ftyp":
        return "audio/mp4"
    if len(raw) >= 3 and raw[:3] == b"ID3":
        return "audio/mpeg"
    if len(raw) >= 2 and raw[0] == 0xFF and (raw[1] & 0xE0) == 0xE0:
        # MPEG audio / ADTS sync word (covers raw .mp3 and .aac frames)
        if (raw[1] & 0xF6) == 0xF0:
            return "audio/aac"
        return "audio/mpeg"
    return None


async def validate_audio_to_part(upload: UploadFile) -> Tuple[types.Part, str, int]:
    """Validate uploaded audio MIME type, magic bytes, and max upload size in memory."""
    settings = get_settings()
    max_bytes = max(256 * 1024, settings.MAX_AUDIO_UPLOAD_BYTES)

    filename = (upload.filename or "").strip()
    ext = Path(filename).suffix.lower() if filename else ""
    base_mime = _strip_mime_params(upload.content_type or "")

    if ext and ext not in ALLOWED_AUDIO_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported audio format. Please record or upload WEBM, OGG, WAV, MP3, MP4, M4A, AAC, or FLAC audio.",
        )

    if base_mime and base_mime not in ALLOWED_AUDIO_MIME_ALIASES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported audio MIME type. Please use browser audio recording or standard audio files.",
        )

    if not ext and not base_mime:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to identify uploaded audio file format.",
        )

    raw = await upload.read(max_bytes + 1)
    if not raw:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Recorded audio file is empty. Please speak into your microphone and try again.",
        )

    if len(raw) > max_bytes:
        max_mb = max(1, round(max_bytes / (1024 * 1024)))
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Audio recording exceeds maximum size of {max_mb} MB. Please keep clips concise.",
        )

    detected_mime = _detect_audio_container(raw)
    if detected_mime is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file does not match a valid supported audio container.",
        )

    expected_from_mime = ALLOWED_AUDIO_MIME_ALIASES.get(base_mime)
    expected_from_ext = EXT_TO_CANONICAL_MIME.get(ext)

    # Allow compatible AAC/MP3 MPEG frame ambiguity while catching spoofed non-matching formats
    mpeg_pair = {"audio/mpeg", "audio/aac"}
    if expected_from_mime and expected_from_mime != detected_mime:
        if not ({expected_from_mime, detected_mime} <= mpeg_pair):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Audio file contents do not match the declared audio MIME type.",
            )

    if expected_from_ext and expected_from_ext != detected_mime:
        if not ({expected_from_ext, detected_mime} <= mpeg_pair):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Audio file contents do not match the file extension.",
            )

    canonical_mime = detected_mime
    part = types.Part.from_bytes(data=raw, mime_type=canonical_mime)
    return part, canonical_mime, len(raw)
