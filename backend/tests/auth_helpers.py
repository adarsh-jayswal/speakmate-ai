"""Shared test authentication helpers supporting HttpOnly cookies, CSRF, and real verification."""
from urllib.parse import parse_qs, urlparse

from fastapi.testclient import TestClient

from app.services.email_service import dev_email_outbox


def extract_token_from_outbox(email: str, purpose: str) -> str:
    """Read the latest verification or reset token from the local dev outbox."""
    normalized = email.strip().lower()
    for msg in dev_email_outbox.list_messages(email=normalized):
        if msg.get("purpose") == purpose and msg.get("action_url"):
            parsed = urlparse(msg["action_url"])
            tokens = parse_qs(parsed.query).get("token", [])
            if tokens:
                return tokens[0]
    raise AssertionError(f"No {purpose} email found in dev outbox for {normalized}")


class AuthenticatedSessionClient:
    """Per-user isolated cookie + CSRF session wrapper over FastAPI TestClient."""

    def __init__(self, app, user_dict: dict, cookies: dict, csrf_token: str) -> None:
        self._client = TestClient(app)
        self.user = user_dict
        self.user_id = user_dict["id"]
        self.csrf_token = csrf_token
        self.session_cookie = cookies["speakmate_session"]
        self._sync_cookies(cookies)

    def _sync_cookies(self, cookies) -> None:
        for k, v in cookies.items():
            self._client.cookies.set(k, v)
        if "speakmate_session" in cookies:
            self.session_cookie = cookies["speakmate_session"]
        if "speakmate_csrf" in cookies:
            self.csrf_token = cookies["speakmate_csrf"]

    @property
    def csrf_headers(self) -> dict:
        return {"X-CSRF-Token": self.csrf_token}

    def get(self, url: str, **kwargs):
        return self._client.get(url, **kwargs)

    def post(self, url: str, include_csrf: bool = True, **kwargs):
        headers = dict(kwargs.pop("headers", {}) or {})
        if include_csrf:
            headers.setdefault("X-CSRF-Token", self.csrf_token)
        res = self._client.post(url, headers=headers, **kwargs)
        self._sync_cookies(res.cookies)
        return res

    def patch(self, url: str, include_csrf: bool = True, **kwargs):
        headers = dict(kwargs.pop("headers", {}) or {})
        if include_csrf:
            headers.setdefault("X-CSRF-Token", self.csrf_token)
        res = self._client.patch(url, headers=headers, **kwargs)
        self._sync_cookies(res.cookies)
        return res

    def delete(self, url: str, include_csrf: bool = True, **kwargs):
        headers = dict(kwargs.pop("headers", {}) or {})
        if include_csrf:
            headers.setdefault("X-CSRF-Token", self.csrf_token)
        res = self._client.request("DELETE", url, headers=headers, **kwargs)
        self._sync_cookies(res.cookies)
        return res


def register_verify_and_login(
    app,
    email: str,
    full_name: str = "Test Learner",
    password: str = "Password123!",
) -> AuthenticatedSessionClient:
    """Register a user, verify email via real token from outbox, and return an isolated cookie session."""
    tc = TestClient(app)
    reg = tc.post(
        "/api/v1/auth/register",
        json={"full_name": full_name, "email": email, "password": password},
    )
    if reg.status_code == 201:
        raw_token = extract_token_from_outbox(email, "email_verification")
        csrf = reg.json()["csrf_token"]
        verify_res = tc.post(
            "/api/v1/auth/verify-email",
            headers={"X-CSRF-Token": csrf},
            json={"token": raw_token},
        )
        assert verify_res.status_code == 200, verify_res.text
        data = verify_res.json()
        return AuthenticatedSessionClient(
            app=app,
            user_dict=data["user"],
            cookies=dict(tc.cookies),
            csrf_token=data["csrf_token"],
        )

    login_res = tc.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert login_res.status_code == 200, login_res.text
    data = login_res.json()
    return AuthenticatedSessionClient(
        app=app,
        user_dict=data["user"],
        cookies=dict(tc.cookies),
        csrf_token=data["csrf_token"],
    )
