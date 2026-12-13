import json
from typing import Optional, Type, TypeVar

from fastapi import HTTPException, status
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel, ValidationError

from app.core.config import get_settings
from app.services.rate_limiter import DistributedRateLimiter

TModel = TypeVar("TModel", bound=BaseModel)

_PLACEHOLDER_KEYS = {"", "your_gemini_api_key_here", "changeme", "replace_me"}

ai_rate_limiter = DistributedRateLimiter(
    namespace="ai",
    detail_prefix="AI rate limit reached",
)


def _create_client(api_key: str, timeout_seconds: int) -> genai.Client:
    clean_key = (api_key or "").strip()
    if not clean_key or clean_key.lower() in _PLACEHOLDER_KEYS:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Gemini API key is not configured on the server. "
                "Add a valid GEMINI_API_KEY in backend/.env and restart the backend."
            ),
        )
    timeout_ms = max(5000, timeout_seconds * 1000)
    return genai.Client(
        api_key=clean_key,
        http_options=types.HttpOptions(timeout=timeout_ms),
    )


def _map_genai_api_error(exc: genai_errors.APIError) -> HTTPException:
    code = getattr(exc, "code", None)
    status_text = str(getattr(exc, "status", "") or "").upper()
    msg_lower = str(exc).lower()

    if code in (401, 403) or "api_key_invalid" in msg_lower or "api key not valid" in msg_lower or "permission_denied" in status_text:
        return HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Gemini AI authentication failed. Please verify GEMINI_API_KEY in backend/.env."
            ),
        )
    if code == 429 or "resource_exhausted" in status_text or "quota" in msg_lower:
        return HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Gemini AI quota exceeded. Please wait a moment and try again.",
        )
    if code == 404 or "not_found" in status_text:
        return HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Configured Gemini model is currently unavailable. Check GEMINI_MODEL in backend/.env.",
        )
    if code == 400 or "invalid_argument" in status_text:
        return HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The AI request could not be processed. Please refine your input and try again.",
        )
    return HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY,
        detail="Gemini AI service returned an unexpected error. Please try again.",
    )


def _strip_json_fences(raw_text: str) -> str:
    text = raw_text.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    return text


def generate_structured_response(
    *,
    system_instruction: str,
    user_prompt: str,
    response_schema: Type[TModel],
    temperature: float = 0.4,
    image_part: Optional[types.Part] = None,
    media_part: Optional[types.Part] = None,
    client_override: Optional[genai.Client] = None,
) -> tuple[TModel, str]:
    """Call Gemini using google-genai structured JSON output and validate with Pydantic."""
    settings = get_settings()
    client = client_override or _create_client(
        settings.GEMINI_API_KEY,
        settings.AI_REQUEST_TIMEOUT_SECONDS,
    )

    candidate_models = [settings.GEMINI_MODEL.strip()]
    fallback = (settings.GEMINI_FALLBACK_MODEL or "").strip()
    if fallback and fallback not in candidate_models:
        candidate_models.append(fallback)

    config = types.GenerateContentConfig(
        system_instruction=system_instruction,
        temperature=temperature,
        max_output_tokens=2048,
        response_mime_type="application/json",
        response_schema=response_schema,
    )

    active_media = media_part if media_part is not None else image_part
    contents_payload = [active_media, user_prompt] if active_media is not None else user_prompt

    last_api_error: Optional[genai_errors.APIError] = None
    response = None
    used_model = candidate_models[0]

    for model_name in candidate_models:
        used_model = model_name
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=contents_payload,
                config=config,
            )
            last_api_error = None
            break
        except genai_errors.APIError as exc:
            last_api_error = exc
            code = getattr(exc, "code", None)
            status_text = str(getattr(exc, "status", "") or "").upper()
            # Retry on fallback model only if model itself is unavailable
            if (code == 404 or "NOT_FOUND" in status_text) and model_name != candidate_models[-1]:
                continue
            raise _map_genai_api_error(exc) from exc
        except (TimeoutError, OSError) as exc:
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail="Network timeout while contacting Gemini AI. Please try again.",
            ) from exc
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Unable to reach Gemini AI service right now. Please try again.",
            ) from exc

    if last_api_error is not None:
        raise _map_genai_api_error(last_api_error) from last_api_error

    if response is None:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gemini AI did not return a response.",
        )

    parsed_obj = getattr(response, "parsed", None)
    if isinstance(parsed_obj, response_schema):
        return parsed_obj, used_model

    raw_text = (getattr(response, "text", None) or "").strip()
    if not raw_text:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gemini AI returned an empty response. Please rephrase and try again.",
        )

    try:
        cleaned = _strip_json_fences(raw_text)
        data = json.loads(cleaned)
        return response_schema.model_validate(data), used_model
    except (json.JSONDecodeError, ValidationError) as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gemini AI returned an invalid response format. Please try again.",
        ) from exc
