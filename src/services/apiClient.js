/**
 * Centralized Fetch API Client for SpeakMate AI.
 *
 * Security (Milestone 7.2):
 * - Authentication sessions rely strictly on backend HttpOnly, SameSite (and Secure in HTTPS/prod)
 *   cookies sent via `credentials: 'include'`.
 * - No JWT access tokens or passwords are ever stored in localStorage, sessionStorage, or JS globals.
 * - State-changing requests (POST, PUT, PATCH, DELETE) send `X-CSRF-Token` sourced from memory
 *   (populated by `/api/v1/auth/csrf`, `/login`, `/register`, `/me`) or the `speakmate_csrf` cookie.
 */

const envApiBaseUrl =
  typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.VITE_API_BASE_URL
    : undefined;

const isDevEnv = Boolean(
  typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.DEV
);

const RAW_BASE_URL =
  envApiBaseUrl !== undefined
    ? String(envApiBaseUrl).trim()
    : isDevEnv
      ? 'http://localhost:8000'
      : '';

export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, '');

function buildApiUrl(path) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

const LEGACY_TOKEN_STORAGE_KEY = 'speakmate_access_token';
const REMEMBER_STORAGE_KEY = 'speakmate_remember_me';
const CSRF_COOKIE_NAME = 'speakmate_csrf';
const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

let inMemoryCsrfToken = '';
let unauthorizedHandler = null;

// Clean up any pre-7.2 client token storage left behind in browser storage
try {
  if (typeof window !== 'undefined') {
    window.sessionStorage?.removeItem(LEGACY_TOKEN_STORAGE_KEY);
    window.localStorage?.removeItem(LEGACY_TOKEN_STORAGE_KEY);
  }
} catch {
  // Ignore storage cleanup errors
}

export class ApiError extends Error {
  constructor(message, status = 0, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === 'function' ? handler : null;
}

export function setCsrfToken(token) {
  inMemoryCsrfToken = token || '';
}

export function clearCsrfToken() {
  inMemoryCsrfToken = '';
}

function readCsrfCookie() {
  try {
    if (typeof document === 'undefined' || !document.cookie) return '';
    const pairs = document.cookie.split(';');
    for (const pair of pairs) {
      const idx = pair.indexOf('=');
      if (idx === -1) continue;
      const name = pair.slice(0, idx).trim();
      if (name === CSRF_COOKIE_NAME) {
        return decodeURIComponent(pair.slice(idx + 1).trim());
      }
    }
  } catch {
    // Ignore cookie read failures
  }
  return '';
}

export function getCsrfToken() {
  return inMemoryCsrfToken || readCsrfCookie() || '';
}

export function getRememberMePreference() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(REMEMBER_STORAGE_KEY) === 'true';
    }
  } catch {
    // Ignore storage access failures
  }
  return false;
}

export function setRememberMePreference(rememberMe = false) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(REMEMBER_STORAGE_KEY, rememberMe ? 'true' : 'false');
    }
  } catch {
    // Ignore storage access failures
  }
}

async function ensureCsrfToken() {
  const existing = getCsrfToken();
  if (existing) return existing;
  try {
    const res = await fetch(buildApiUrl('/api/v1/auth/csrf'), {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.csrf_token) {
        setCsrfToken(data.csrf_token);
        return data.csrf_token;
      }
    }
  } catch {
    // Main request will report network connectivity failure if backend is offline
  }
  return getCsrfToken();
}

function extractErrorMessage(payload, status) {
  if (!payload) {
    return `Request failed with status ${status}.`;
  }
  if (typeof payload.detail === 'string') {
    return payload.detail;
  }
  if (Array.isArray(payload.detail) && payload.detail.length > 0) {
    const first = payload.detail[0];
    if (typeof first === 'string') return first;
    if (first && typeof first.msg === 'string') {
      const field = Array.isArray(first.loc) ? first.loc[first.loc.length - 1] : '';
      return field ? `${field}: ${first.msg}` : first.msg;
    }
  }
  if (typeof payload.message === 'string') {
    return payload.message;
  }
  return `Request failed with status ${status}.`;
}

export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body = undefined,
    headers = {},
    skipUnauthorizedHandler = false,
  } = options;

  const upperMethod = String(method).toUpperCase();
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const requestHeaders = {
    Accept: 'application/json',
    ...headers,
  };

  if (body !== undefined && !isFormData) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  if (STATE_CHANGING_METHODS.has(upperMethod)) {
    const csrf = await ensureCsrfToken();
    if (csrf) {
      requestHeaders['X-CSRF-Token'] = csrf;
    }
  }

  let response;
  try {
    response = await fetch(buildApiUrl(path), {
      method: upperMethod,
      credentials: 'include',
      headers: requestHeaders,
      body:
        body === undefined
          ? undefined
          : isFormData
          ? body
          : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      'Unable to reach the backend server. Please make sure the FastAPI service is running.',
      0
    );
  }

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (payload && typeof payload.csrf_token === 'string' && payload.csrf_token) {
    setCsrfToken(payload.csrf_token);
  }

  if (!response.ok) {
    const message = extractErrorMessage(payload, response.status);
    if (response.status === 401 && !skipUnauthorizedHandler) {
      clearCsrfToken();
      if (unauthorizedHandler) {
        unauthorizedHandler(message);
      }
    }
    throw new ApiError(message, response.status, payload);
  }

  return payload;
}
