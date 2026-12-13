from collections import defaultdict, deque
import logging
import threading
import time
from typing import Any, Deque, Dict, Optional
import uuid

from fastapi import HTTPException, status
import redis

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class InMemorySlidingWindowBackend:
    """Thread-safe in-memory sliding-window backend (local development fallback)."""

    def __init__(self) -> None:
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def hit(self, key: str, max_requests: int, window_seconds: int) -> tuple[bool, int]:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            q = self._hits[key]
            while q and q[0] <= cutoff:
                q.popleft()
            if len(q) >= max_requests:
                retry_after = max(1, int(window_seconds - (now - q[0])))
                return False, retry_after
            q.append(now)
            return True, 0

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


class RedisSlidingWindowBackend:
    """Distributed Redis sorted-set sliding-window rate-limit backend."""

    def __init__(self, redis_url: str, client: Optional[Any] = None) -> None:
        self.redis_url = redis_url
        self._client = client

    def _get_client(self) -> Any:
        if self._client is None:
            settings = get_settings()
            connect_timeout = max(3.0, float(settings.REDIS_CONNECT_TIMEOUT_SECONDS))
            socket_timeout = max(3.0, float(settings.REDIS_SOCKET_TIMEOUT_SECONDS))
            self._client = redis.from_url(
                self.redis_url,
                decode_responses=True,
                socket_connect_timeout=connect_timeout,
                socket_timeout=socket_timeout,
            )
        return self._client

    def hit(self, key: str, max_requests: int, window_seconds: int) -> tuple[bool, int]:
        client = self._get_client()
        now = time.time()
        cutoff = now - window_seconds

        pipe = client.pipeline(transaction=True)
        pipe.zremrangebyscore(key, 0, cutoff)
        pipe.zcard(key)
        pipe.zrange(key, 0, 0, withscores=True)
        _, current_count, oldest = pipe.execute()

        if int(current_count) >= max_requests:
            retry_after = window_seconds
            if oldest:
                oldest_score = float(oldest[0][1])
                retry_after = max(1, int(window_seconds - (now - oldest_score)))
            return False, retry_after

        member = f"{now:.6f}:{uuid.uuid4().hex}"
        write_pipe = client.pipeline(transaction=True)
        write_pipe.zadd(key, {member: now})
        write_pipe.expire(key, window_seconds + 1)
        write_pipe.execute()
        return True, 0


class DistributedRateLimiter:
    """Rate limiter supporting Redis in multi-worker production and in-memory fallback locally."""

    def __init__(self, namespace: str, detail_prefix: str = "Rate limit exceeded") -> None:
        self.namespace = namespace
        self.detail_prefix = detail_prefix
        self._memory = InMemorySlidingWindowBackend()
        self._redis_backend: Optional[RedisSlidingWindowBackend] = None
        self._redis_url_cached: str = ""
        self._lock = threading.Lock()

    def _get_redis_backend(self) -> Optional[RedisSlidingWindowBackend]:
        settings = get_settings()
        redis_url = (settings.REDIS_URL or "").strip()
        if not redis_url:
            return None
        with self._lock:
            if self._redis_backend is None or self._redis_url_cached != redis_url:
                self._redis_backend = RedisSlidingWindowBackend(redis_url)
                self._redis_url_cached = redis_url
            return self._redis_backend

    def set_redis_client_for_testing(self, client: Any, redis_url: str = "redis://test") -> None:
        with self._lock:
            self._redis_backend = RedisSlidingWindowBackend(redis_url, client=client)
            self._redis_url_cached = redis_url

    def check(self, subject_key: Any, max_requests: int, window_seconds: int) -> None:
        if max_requests <= 0 or window_seconds <= 0:
            return

        namespaced_key = f"speakmate:rl:{self.namespace}:{subject_key}"
        redis_backend = self._get_redis_backend()
        allowed = True
        retry_after = 0

        if redis_backend is not None:
            try:
                allowed, retry_after = redis_backend.hit(namespaced_key, max_requests, window_seconds)
            except Exception as exc:
                logger.warning(
                    "Redis rate limiter unavailable (%s); falling back to in-memory limiter.",
                    type(exc).__name__,
                )
                allowed, retry_after = self._memory.hit(namespaced_key, max_requests, window_seconds)
        else:
            allowed, retry_after = self._memory.hit(namespaced_key, max_requests, window_seconds)

        if not allowed:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=(
                    f"{self.detail_prefix} ({max_requests} requests per "
                    f"{window_seconds}s). Please wait {retry_after}s and try again."
                ),
                headers={"Retry-After": str(retry_after)},
            )

    def reset(self) -> None:
        self._memory.reset()
        with self._lock:
            self._redis_backend = None
            self._redis_url_cached = ""


def check_redis_health() -> str:
    """Return live Redis connection status without leaking connection credentials."""
    settings = get_settings()
    redis_url = (settings.REDIS_URL or "").strip()
    if not redis_url:
        return "in_memory_fallback"
    client = None
    try:
        connect_timeout = max(3.0, float(settings.REDIS_CONNECT_TIMEOUT_SECONDS))
        socket_timeout = max(3.0, float(settings.REDIS_SOCKET_TIMEOUT_SECONDS))
        client = redis.from_url(
            redis_url,
            decode_responses=True,
            socket_connect_timeout=connect_timeout,
            socket_timeout=socket_timeout,
        )
        ok = client.ping()
        return "connected" if ok else "unreachable"
    except Exception:
        return "unreachable"
    finally:
        if client is not None:
            close_fn = getattr(client, "close", None)
            if callable(close_fn):
                try:
                    close_fn()
                except Exception:
                    pass


auth_rate_limiter = DistributedRateLimiter(
    namespace="auth",
    detail_prefix="Too many authentication attempts",
)
