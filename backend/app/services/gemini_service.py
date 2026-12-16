import json
import logging
import time
from typing import List, Optional, Type, TypeVar

from fastapi import HTTPException, status
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel, ValidationError

from app.core.config import Settings, get_settings
from app.core.logging_config import redact_sensitive_text
from app.services.rate_limiter import DistributedRateLimiter

TModel = TypeVar("TModel", bound=BaseModel)

logger = logging.getLogger("speakmate.ai")

_PLACEHOLDER_KEYS = {"", "your_gemini_api_key_here", "changeme", "replace_me"}
DEFAULT_RESILIENT_FALLBACK_MODELS = ("gemini-3.5-flash", "gemini-3.1-flash-lite")
_FAILOVER_STATUS_CODES = {404, 408, 429, 500, 502, 503, 504}
_FAILOVER_STATUS_TOKENS = (
    "NOT_FOUND",
    "UNAVAILABLE",
    "RESOURCE_EXHAUSTED",
    "DEADLINE_EXCEEDED",
    "INTERNAL",
)

ai_rate_limiter = DistributedRateLimiter(
    namespace="ai",
    detail_prefix="AI rate limit reached",
)


class _DiagnosticPingSchema(BaseModel):
    ok: bool


def _is_key_configured(api_key: str) -> bool:
    clean_key = (api_key or "").strip()
    return bool(clean_key and clean_key.lower() not in _PLACEHOLDER_KEYS)


def get_candidate_models(settings: Optional[Settings] = None) -> List[str]:
    """Return ordered, deduplicated Gemini models starting with configured primary & fallback."""
    cfg = settings or get_settings()
    ordered: List[str] = []
    for raw in (cfg.GEMINI_MODEL, cfg.GEMINI_FALLBACK_MODEL, *DEFAULT_RESILIENT_FALLBACK_MODELS):
        name = (raw or "").strip()
        if name and name not in ordered:
            ordered.append(name)
    return ordered or ["gemini-3.5-flash"]


def _sanitize_error_detail(exc: Exception) -> str:
    cleaned = redact_sensitive_text(str(exc)).replace("\r", " ").replace("\n", " ").strip()
    return cleaned[:240] if len(cleaned) > 240 else cleaned


def _create_client(api_key: str, timeout_seconds: int) -> genai.Client:
    clean_key = (api_key or "").strip()
    if not _is_key_configured(clean_key):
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
        http_options=types.HttpOptions(
            timeout=timeout_ms,
            retry_options=types.HttpRetryOptions(
                attempts=2,
                initial_delay=0.5,
                max_delay=2.0,
            ),
        ),
    )


def _is_failover_api_error(exc: genai_errors.APIError) -> bool:
    code = getattr(exc, "code", None)
    status_text = str(getattr(exc, "status", "") or "").upper()
    if code in _FAILOVER_STATUS_CODES:
        return True
    return any(token in status_text for token in _FAILOVER_STATUS_TOKENS)


def _map_genai_api_error(exc: genai_errors.APIError) -> HTTPException:
    code = getattr(exc, "code", None)
    status_text = str(getattr(exc, "status", "") or "").upper()
    msg_lower = str(exc).lower()

    if (
        code in (401, 403)
        or "api_key_invalid" in msg_lower
        or "api key not valid" in msg_lower
        or "permission_denied" in status_text
    ):
        return HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Gemini AI authentication failed. Please verify GEMINI_API_KEY on the server."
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
            detail="Configured Gemini model is currently unavailable. Check GEMINI_MODEL on the server.",
        )
    if code == 503 or "unavailable" in status_text or "high demand" in msg_lower:
        return HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Gemini AI is temporarily experiencing high demand. Please try again in a moment.",
        )
    if code in (408, 504) or "deadline_exceeded" in status_text or "timed out" in msg_lower:
        return HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Gemini AI took too long to respond. Please try again.",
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


def _parse_structured_response(
    response: object,
    response_schema: Type[TModel],
) -> TModel:
    if response is None:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gemini AI did not return a response.",
        )

    parsed_obj = getattr(response, "parsed", None)
    if isinstance(parsed_obj, response_schema):
        return parsed_obj

    raw_text = (getattr(response, "text", None) or "").strip()
    if not raw_text:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gemini AI returned an empty response. Please rephrase and try again.",
        )

    try:
        cleaned = _strip_json_fences(raw_text)
        data = json.loads(cleaned)
        return response_schema.model_validate(data)
    except (json.JSONDecodeError, ValidationError) as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gemini AI returned an invalid response format. Please try again.",
        ) from exc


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
    """Call Gemini using google-genai structured JSON output with resilient failover & logging."""
    settings = get_settings()
    client = client_override or _create_client(
        settings.GEMINI_API_KEY,
        settings.AI_REQUEST_TIMEOUT_SECONDS,
    )

    candidate_models = get_candidate_models(settings)

    config = types.GenerateContentConfig(
        system_instruction=system_instruction,
        temperature=temperature,
        max_output_tokens=2048,
        response_mime_type="application/json",
        response_schema=response_schema,
        automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True),
    )

    active_media = media_part if media_part is not None else image_part
    contents_payload = [active_media, user_prompt] if active_media is not None else user_prompt

    last_http_error: Optional[HTTPException] = None

    for idx, model_name in enumerate(candidate_models):
        has_next = idx < len(candidate_models) - 1
        next_model = candidate_models[idx + 1] if has_next else None
        started = time.perf_counter()

        try:
            response = client.models.generate_content(
                model=model_name,
                contents=contents_payload,
                config=config,
            )
            parsed = _parse_structured_response(response, response_schema)
            if idx > 0:
                logger.info(
                    "Gemini fallback model '%s' succeeded (primary '%s' unavailable) in %.0fms.",
                    model_name,
                    candidate_models[0],
                    (time.perf_counter() - started) * 1000,
                )
            return parsed, model_name
        except genai_errors.APIError as exc:
            code = getattr(exc, "code", None)
            status_text = str(getattr(exc, "status", "") or "").upper()
            detail = _sanitize_error_detail(exc)
            mapped_exc = _map_genai_api_error(exc)
            last_http_error = mapped_exc

            if _is_failover_api_error(exc) and has_next:
                logger.warning(
                    "Gemini model '%s' failed (%s code=%s status=%s: %s); trying fallback '%s'.",
                    model_name,
                    type(exc).__name__,
                    code,
                    status_text or "UNKNOWN",
                    detail,
                    next_model,
                )
                continue

            logger.error(
                "Gemini API call failed on model '%s' (%s code=%s status=%s: %s).",
                model_name,
                type(exc).__name__,
                code,
                status_text or "UNKNOWN",
                detail,
            )
            raise mapped_exc from exc
        except (TimeoutError, OSError) as exc:
            detail = _sanitize_error_detail(exc)
            timeout_exc = HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail="Network timeout while contacting Gemini AI. Please try again.",
            )
            last_http_error = timeout_exc
            if has_next:
                logger.warning(
                    "Gemini model '%s' timed out (%s: %s); trying fallback '%s'.",
                    model_name,
                    type(exc).__name__,
                    detail,
                    next_model,
                )
                continue
            logger.error(
                "Gemini network timeout on model '%s' (%s: %s).",
                model_name,
                type(exc).__name__,
                detail,
            )
            raise timeout_exc from exc
        except HTTPException as exc:
            last_http_error = exc
            if has_next and exc.status_code >= 500:
                logger.warning(
                    "Gemini model '%s' returned malformed/empty response (%s); trying fallback '%s'.",
                    model_name,
                    exc.detail,
                    next_model,
                )
                continue
            logger.error(
                "Gemini response error on model '%s' (HTTP %s: %s).",
                model_name,
                exc.status_code,
                exc.detail,
            )
            raise
        except Exception as exc:
            detail = _sanitize_error_detail(exc)
            unexpected_exc = HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Unable to reach Gemini AI service right now. Please try again.",
            )
            last_http_error = unexpected_exc
            if has_next:
                logger.warning(
                    "Gemini unexpected failure on '%s' (%s: %s); trying fallback '%s'.",
                    model_name,
                    type(exc).__name__,
                    detail,
                    next_model,
                )
                continue
            logger.error(
                "Gemini unexpected failure on final model '%s' (%s: %s).",
                model_name,
                type(exc).__name__,
                detail,
            )
            raise unexpected_exc from exc

    if last_http_error is not None:
        raise last_http_error

    raise HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY,
        detail="Gemini AI did not return a response.",
    )


def diagnose_gemini_connectivity(
    *,
    client_override: Optional[genai.Client] = None,
) -> dict:
    """Safely verify live Gemini connectivity and fallback models without leaking secrets."""
    settings = get_settings()
    candidate_models = get_candidate_models(settings)
    primary_model = candidate_models[0]
    fallback_models = candidate_models[1:]

    if client_override is None and not _is_key_configured(settings.GEMINI_API_KEY):
        return {
            "status": "unconfigured",
            "configured": False,
            "primary_model": primary_model,
            "fallback_models": fallback_models,
            "active_model": None,
            "probe_results": [],
        }

    client = client_override or _create_client(
        settings.GEMINI_API_KEY,
        min(settings.AI_REQUEST_TIMEOUT_SECONDS, 15),
    )
    config = types.GenerateContentConfig(
        system_instruction="Respond strictly with JSON matching the schema.",
        temperature=0.0,
        max_output_tokens=32,
        response_mime_type="application/json",
        response_schema=_DiagnosticPingSchema,
        automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True),
    )

    probe_results = []
    active_model: Optional[str] = None

    for idx, model_name in enumerate(candidate_models):
        started = time.perf_counter()
        try:
            response = client.models.generate_content(
                model=model_name,
                contents='Return {"ok": true}.',
                config=config,
            )
            parsed = _parse_structured_response(response, _DiagnosticPingSchema)
            latency_ms = round((time.perf_counter() - started) * 1000, 2)
            if parsed.ok:
                active_model = model_name
                probe_results.append(
                    {
                        "model": model_name,
                        "status": "ok",
                        "latency_ms": latency_ms,
                        "detail": "Structured response succeeded.",
                    }
                )
                break
            probe_results.append(
                {
                    "model": model_name,
                    "status": "error",
                    "latency_ms": latency_ms,
                    "detail": "Diagnostic response returned ok=false.",
                }
            )
        except genai_errors.APIError as exc:
            latency_ms = round((time.perf_counter() - started) * 1000, 2)
            code = getattr(exc, "code", None)
            status_text = str(getattr(exc, "status", "") or "").upper()
            mapped = _map_genai_api_error(exc)
            if mapped.status_code == status.HTTP_429_TOO_MANY_REQUESTS:
                probe_status = "rate_limited"
            elif mapped.status_code == status.HTTP_504_GATEWAY_TIMEOUT:
                probe_status = "timeout"
            elif mapped.status_code == status.HTTP_503_SERVICE_UNAVAILABLE:
                probe_status = "unavailable"
            else:
                probe_status = "error"
            probe_results.append(
                {
                    "model": model_name,
                    "status": probe_status,
                    "latency_ms": latency_ms,
                    "detail": f"code={code} status={status_text or 'UNKNOWN'} ({_sanitize_error_detail(exc)})",
                }
            )
            if not _is_failover_api_error(exc) and idx == 0:
                # Authentication or invalid request errors affect all models equally
                break
        except (TimeoutError, OSError) as exc:
            latency_ms = round((time.perf_counter() - started) * 1000, 2)
            probe_results.append(
                {
                    "model": model_name,
                    "status": "timeout",
                    "latency_ms": latency_ms,
                    "detail": _sanitize_error_detail(exc),
                }
            )
        except Exception as exc:
            latency_ms = round((time.perf_counter() - started) * 1000, 2)
            probe_results.append(
                {
                    "model": model_name,
                    "status": "error",
                    "latency_ms": latency_ms,
                    "detail": f"{type(exc).__name__}: {_sanitize_error_detail(exc)}",
                }
            )

    if active_model == primary_model:
        overall = "connected"
    elif active_model is not None:
        overall = "degraded"
    else:
        overall = "unavailable"

    return {
        "status": overall,
        "configured": True,
        "primary_model": primary_model,
        "fallback_models": fallback_models,
        "active_model": active_model,
        "probe_results": probe_results,
    }
